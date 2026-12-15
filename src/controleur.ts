import { readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import * as vscode from 'vscode';
import { Installateur } from './installateur.ts';
import { echecs, regressions, type Bilan } from './noyau/bilan.ts';
import { avecCellesQuiSEnServent, estDuCode, fichiersDeCode } from './noyau/code.ts';
import { FONCTIONS_LIBFT } from './noyau/libft.ts';
import { estDans, NOMS, projetDans, projetDuFichier, type Projet } from './noyau/projet.ts';
import { message, signaler, type Services } from './services.ts';
import { version, type Testeur } from './tdf/installation.ts';
import { lancerTests, TestsArretes } from './tdf/lanceur.ts';
import { surveiller } from './tdf/surveillance.ts';
import { BarreEtat } from './ui/barreEtat.ts';
import { Boutons } from './ui/boutons.ts';
import { adresse, cheminReel } from './ui/chemins.ts';
import { Norme } from './ui/norme.ts';
import { OngletTests, type Demande } from './ui/ongletTests.ts';
import { Problemes } from './ui/problemes.ts';
import { TerminalTesteur } from './ui/terminal.ts';
import { Vue } from './ui/vue.ts';

interface Course {
  projet: Projet;
  /** Libft : seulement ces fonctions. undefined : tout. */
  fonctions: string[] | undefined;
  faits: number;
  arret: AbortController;
}

/** Relie les morceaux : quel projet est ouvert, quoi tester, quoi afficher. */
export class Controleur implements vscode.Disposable {
  private readonly services: Services;
  private readonly installateur: Installateur;
  private readonly norme: Norme;
  private readonly barre = new BarreEtat();
  private readonly terminal = new TerminalTesteur();
  private readonly boutons = new Boutons();
  private readonly problemes = new Problemes();
  private readonly onglet = new OngletTests((demande) => this.lancer(demande));
  private readonly abonnements: vscode.Disposable[];
  private projet: Projet | undefined;
  private vue: Vue | undefined;
  private course: Course | undefined;

  constructor(services: Services) {
    this.services = services;
    this.installateur = new Installateur(services, () => this.course !== undefined || this.terminal.ouvert);
    this.norme = new Norme(services.norminette, services.journal);
    this.abonnements = [this.installateur, this.norme, this.barre, this.terminal, this.boutons, this.problemes, this.onglet];
  }

  demarrer(): void {
    const { maison, journal } = this.services;
    this.abonnements.push(
      surveiller(maison.fichiersASurveiller, () => this.rafraichir()),
      this.installateur.surChangement(() => {
        this.rafraichir();
        void this.norme.ouvrir(this.projet, true);
      }),
      vscode.window.onDidChangeActiveTextEditor(() => this.changerDeProjet()),
      vscode.workspace.onDidChangeWorkspaceFolders(() => this.changerDeProjet()),
      vscode.workspace.onDidSaveTextDocument((document) => this.surEnregistrement(document)),
      vscode.workspace.onDidDeleteFiles(({ files }) => {
        this.norme.oublier(files);
        this.changerDeProjet();
      }),
      vscode.workspace.onDidChangeConfiguration((changement) => {
        if (changement.affectsConfiguration('tdf')) {
          this.rafraichir();
          void this.norme.ouvrir(this.projet, true);
        }
      }),
    );
    this.changerDeProjet();

    const testeur = this.installateur.testeur();
    journal.info(testeur ? `tdf ${version(testeur)} dans ${testeur.racine}` : 'tdf n\'est pas installé');
    // En arrière-plan : VS Code n'attend ni le réseau, ni la réponse aux questions.
    void this.preparer(testeur);
  }

  dispose(): void {
    this.course?.arret.abort();
    vscode.Disposable.from(...this.abonnements).dispose();
  }

  // ── Commandes ────────────────────────────────────────────────

  /** Le seul chemin vers tdf, pour la barre d'état, l'onglet Tests et les boutons dans le code. */
  async lancer({ fonctions, requete, arret }: Partial<Demande> = {}): Promise<void> {
    const projet = this.projet;
    if (!projet) {
      void vscode.window.showInformationMessage('Aucun projet reconnu ici : ouvre une Libft, un ft_printf, un get_next_line ou un push_swap.');
      return;
    }
    if (this.course) {
      await this.arreterTests();
      return;
    }
    const testeur = this.installateur.testeur();
    if (!testeur) {
      await this.installer();
      return;
    }

    const course: Course = { projet, fonctions: undefined, faits: 0, arret: new AbortController() };
    this.course = course;
    arret?.onCancellationRequested(() => course.arret.abort());
    let bilan: Bilan | undefined;
    let casses: string[] = [];
    try {
      await this.installateur.pret();
      await this.enregistrerLeCode(projet);
      course.fonctions = this.selection(projet, fonctions);
      this.rafraichir();
      this.onglet.commencer(course.fonctions, requete);
      ({ bilan, casses } = await this.tester(testeur, course));
    } catch (erreur) {
      if (erreur instanceof TestsArretes) {
        this.services.journal.info('Tests arrêtés.');
      } else {
        signaler(this.services.journal, 'Les tests n\'ont pas pu aller au bout', erreur);
      }
    } finally {
      this.course = undefined;
      this.rafraichir();
      // Un autre projet a pu être ouvert entre-temps : l'onglet ne montre plus ces tests.
      this.onglet.terminer(this.projet?.chemin === projet.chemin ? bilan : undefined, course.fonctions);
    }
    if (casses.length > 0) {
      await this.alerter(casses);
    }
  }

  async relancerLesEchecs(): Promise<void> {
    const bilan = this.vue?.bilan;
    if (!bilan) {
      await this.lancer();
      return;
    }
    const rouges = echecs(bilan).filter((test) => !test.fauteDuTesteur).map((test) => test.nom);
    if (rouges.length === 0) {
      void vscode.window.showInformationMessage('Aucun test à corriger : il n\'y a rien à relancer.');
      return;
    }
    await this.lancer({ fonctions: rouges });
  }

  async arreterTests(): Promise<void> {
    const course = this.course;
    if (!course) {
      return;
    }
    const arreter = 'Arrêter';
    const choix = await vscode.window.showInformationMessage(`Les tests de ${NOMS[course.projet.module]} sont en cours.`, arreter);
    if (choix === arreter) {
      course.arret.abort();
    }
  }

  /** Ouvre le code à la ligne accusée, avec le message de tdf et l'attendu / obtenu. */
  async voirEchec(nom: string): Promise<void> {
    const test = this.vue?.test(nom);
    const endroit = test && (this.vue?.endroit(test) ?? this.vue?.definitions.get(nom));
    if (!endroit) {
      return;
    }
    const place = new vscode.Range(endroit.ligne, 0, endroit.ligne, 0);
    await vscode.window.showTextDocument(adresse(endroit.chemin), { selection: place });
    await this.onglet.montrerEchec(nom);
  }

  async ouvrirTesteur(): Promise<void> {
    const testeur = this.installateur.testeur();
    if (!testeur) {
      await this.installer();
      return;
    }
    await this.installateur.pret();
    this.terminal.ouvrir(testeur, this.projet);
  }

  async installer(): Promise<void> {
    if (await this.installateur.installer()) {
      await this.proposerLesTests();
    }
  }

  mettreAJour(): Promise<void> {
    return this.installateur.mettreAJour();
  }

  installerNorminette(): Promise<void> {
    return this.installateur.installerNorminette();
  }

  // ── Tests ────────────────────────────────────────────────────

  private async tester(testeur: Testeur, course: Course): Promise<{ bilan: Bilan; casses: string[] }> {
    const { journal, maison, depot, norminette } = this.services;
    const { projet, fonctions } = course;
    const avant = depot.lire(projet)?.bilan;
    const commandeNorminette = norminette.trouver();

    journal.info(`Tests de ${fonctions?.join(', ') ?? NOMS[projet.module]} dans ${projet.chemin}`);
    // L'heure de départ : du code modifié pendant les tests n'a pas été testé.
    const date = new Date();
    const contenu = await lancerTests({
      testeur,
      projet,
      maison,
      fonctions,
      dossierNorminette: commandeNorminette && dirname(commandeNorminette),
      signal: course.arret.signal,
      surSortie: (texte) => journal.append(texte),
      surAvance: (bilan) => this.avancer(course, bilan),
    });
    if (fonctions) {
      depot.completer(projet, { contenu, date });
    } else {
      depot.enregistrer(projet, { contenu, date });
    }
    const bilan = depot.lire(projet)!.bilan;
    journal.info(`Résultat : ${bilan.ok}/${bilan.total}`);
    return { bilan, casses: avant ? regressions(avant, bilan) : [] };
  }

  /** undefined quand il faut tout tester. */
  private selection(projet: Projet, fonctions: string[] | undefined): string[] | undefined {
    if (projet.module !== 'libft' || !fonctions) {
      return undefined;
    }
    const choisies = avecCellesQuiSEnServent(projet.chemin, fonctions, FONCTIONS_LIBFT);
    return choisies.length === FONCTIONS_LIBFT.length ? undefined : choisies;
  }

  private avancer(course: Course, bilan: Bilan): void {
    course.faits = bilan.tests.filter((test) => test.etat !== 'non teste').length;
    this.afficherLaBarre();
    if (this.projet?.chemin === course.projet.chemin) {
      this.onglet.avancer(bilan);
    }
  }

  private async alerter(casses: string[]): Promise<void> {
    const [premiere = ''] = casses;
    const reste = casses.length - 1;
    const texte = reste > 0
      ? `Cassé : ${premiere} et ${reste} de plus passaient avant ta modification.`
      : `Cassé : ${premiere} passait avant ta modification.`;
    this.services.journal.warn(`Cassé : ${casses.join(', ')}`);

    const voir = 'Voir';
    if ((await vscode.window.showWarningMessage(texte, voir)) !== voir) {
      return;
    }
    if (this.vue?.definitions.has(premiere)) {
      await this.voirEchec(premiere);
    } else {
      await vscode.commands.executeCommand('workbench.panel.testResults.view.focus');
    }
  }

  // ── Installation ─────────────────────────────────────────────

  private async preparer(testeur: Testeur | undefined): Promise<void> {
    if (testeur) {
      await this.installateur.mettreAJourSiBesoin(testeur);
    } else if (this.projet && (await this.installateur.proposer())) {
      await this.proposerLesTests();
    }
    await this.proposerNorminette();
  }

  private async proposerLesTests(): Promise<void> {
    const lancer = 'Lancer les tests';
    if (this.projet && (await vscode.window.showInformationMessage('Le testeur des fous est installé.', lancer)) === lancer) {
      await this.lancer();
    }
  }

  private async proposerNorminette(): Promise<void> {
    if (this.projet && this.norme.active) {
      await this.installateur.proposerNorminette();
    }
  }

  // ── Projet et affichage ──────────────────────────────────────

  private chercherProjet(): Projet | undefined {
    const dossiers = (vscode.workspace.workspaceFolders ?? []).filter((dossier) => dossier.uri.scheme === 'file');
    const document = vscode.window.activeTextEditor?.document;

    if (document?.uri.scheme === 'file') {
      const racine = vscode.workspace.getWorkspaceFolder(document.uri)?.uri.fsPath;
      const projet = racine && projetDuFichier(document.uri.fsPath, racine);
      if (projet) {
        return projet;
      }
    }
    // Rien dans l'éditeur : on garde le projet affiché tant qu'il est ouvert.
    const actuel = this.projet && projetDans(this.projet.chemin);
    if (actuel && dossiers.some((dossier) => estDans(actuel.chemin, realpathSync(dossier.uri.fsPath)))) {
      return actuel;
    }
    for (const { uri } of dossiers) {
      const projet = this.premierProjet(uri.fsPath);
      if (projet) {
        return projet;
      }
    }
    return undefined;
  }

  /** Le dossier lui-même, sinon son premier sous-dossier reconnu (~/cursus/libft). */
  private premierProjet(dossier: string): Projet | undefined {
    const direct = projetDans(dossier);
    if (direct) {
      return direct;
    }
    return readdirSync(dossier, { withFileTypes: true })
      .filter((entree) => entree.isDirectory() && !entree.name.startsWith('.'))
      .map((entree) => projetDans(join(dossier, entree.name)))
      .find((projet) => projet !== undefined);
  }

  private changerDeProjet(): void {
    try {
      this.projet = this.chercherProjet();
    } catch (erreur) {
      this.services.journal.warn(`Recherche du projet : ${message(erreur)}`);
      this.projet = undefined;
    }
    this.rafraichir();
    void this.norme.ouvrir(this.projet);
  }

  private surEnregistrement(document: vscode.TextDocument): void {
    const chemin = cheminReel(document.uri);
    if (!chemin || !estDuCode(basename(chemin))) {
      return;
    }
    // Un Makefile ou un libft.h tout neuf peut faire apparaître un projet.
    this.changerDeProjet();
    if (this.projet && estDans(chemin, this.projet.chemin)) {
      void this.norme.verifier([chemin]);
      void this.proposerNorminette();
    }
  }

  private async enregistrerLeCode(projet: Projet): Promise<void> {
    const modifies = vscode.workspace.textDocuments.filter(
      (document) => document.isDirty && document.uri.scheme === 'file' && estDans(realpathSync(document.uri.fsPath), projet.chemin),
    );
    await Promise.all(modifies.map((document) => document.save()));
  }

  private rafraichir(): void {
    try {
      this.vue = this.photographier();
      const course = this.courseAffichee();
      this.afficherLaBarre();
      this.onglet.afficher(this.vue);
      this.boutons.afficher(this.vue, course && (course.fonctions ? new Set(course.fonctions) : 'tout'));
      this.problemes.afficher(this.vue);
    } catch (erreur) {
      this.services.journal.error(`Affichage : ${message(erreur)}`);
    }
  }

  private photographier(): Vue | undefined {
    const { depot, maison, journal } = this.services;
    const projet = this.projet;
    if (!projet) {
      return undefined;
    }
    if (!this.courseAffichee() && depot.synchroniser(projet, maison)) {
      journal.info(`Nouveau résultat de tdf pour ${NOMS[projet.module]}`);
    }
    return new Vue(projet, depot.lire(projet), fichiersDeCode(projet.chemin));
  }

  private courseAffichee(): Course | undefined {
    return this.course?.projet.chemin === this.projet?.chemin ? this.course : undefined;
  }

  private afficherLaBarre(): void {
    const etat = this.vue && {
      projet: this.vue.projet,
      testeurInstalle: this.installateur.testeur() !== undefined,
      installation: this.installateur.enCours,
      enCours: this.courseAffichee(),
      score: this.vue.score,
      perime: this.vue.perime,
    };
    this.barre.afficher(etat, this.services.maison.daltonien);
  }
}
