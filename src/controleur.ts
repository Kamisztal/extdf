import { existsSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import * as vscode from 'vscode';
import { Installateur } from './installateur.ts';
import { echecs, regressions, type Bilan } from './noyau/bilan.ts';
import { avecCellesQuiSEnServent, estDuCode, fichiersDeCode } from './noyau/code.ts';
import { fuitesVerifiees } from './noyau/fuites.ts';
import { enLignes } from './noyau/lignes.ts';
import { FONCTIONS_LIBFT } from './noyau/libft.ts';
import { preparer } from './noyau/pret.ts';
import { estDans, NOMS, premierProjet, projetDans, projetDuFichier, type Projet } from './noyau/projet.ts';
import { changer, estActif } from './reglages.ts';
import { message, signaler, type Services } from './services.ts';
import { Exercices } from './tdf/exercices.ts';
import { version, type Testeur } from './tdf/installation.ts';
import { estProduit } from './tdf/git.ts';
import { lancerTests, TestsArretes, toutArreter } from './tdf/lanceur.ts';
import { surveiller } from './tdf/surveillance.ts';
import { BarreEtat } from './ui/barreEtat.ts';
import { Boutons } from './ui/boutons.ts';
import { adresse, cheminReel } from './ui/chemins.ts';
import { Atelier } from './ui/exam/atelier.ts';
import { rendreLesAides } from './ui/exam/conditions.ts';
import { Header42 } from './ui/header.ts';
import { PanneauMemoire } from './ui/memoire.ts';
import { Norme } from './ui/norme.ts';
import { OngletTests, type Demande } from './ui/ongletTests.ts';
import { Visualiseur } from './ui/piles/visualiseur.ts';
import { PanneauPret } from './ui/pret.ts';
import { Problemes } from './ui/problemes.ts';
import { PageDeReglages, type Constats } from './ui/reglages/panneau.ts';
import { Relecture } from './ui/relecture.ts';
import { Rendu } from './ui/rendu.ts';
import { Survol } from './ui/survol.ts';
import { TerminalTesteur } from './ui/terminal.ts';
import { extensionQuiFaitDeja } from './ui/voisines.ts';
import { Vue } from './ui/vue.ts';

interface Course {
  projet: Projet;
  /** Libft : seulement ces fonctions. undefined : tout. */
  fonctions: string[] | undefined;
  faits: number;
  arret: AbortController;
  /** Lancée par le mode watch, pas par l'étudiant. */
  auto: boolean;
  /** Résolue quand tout est rangé et affiché. */
  fin: Promise<void>;
}

/** Temps laissé à « Tout enregistrer » avant de retester. */
const PAUSE_WATCH = 300;
/** Avec la sauvegarde automatique de VS Code, le code est souvent à moitié écrit : on attend un vrai arrêt. */
const PAUSE_WATCH_AUTOMATIQUE = 3000;
/** Temps laissé à l'étudiant entre deux frappes avant de relire son code. */
const PAUSE_RELECTURE = 300;
/** Temps laissé à un « git checkout » ou à un « make » pour finir de toucher aux fichiers. */
const PAUSE_DISQUE = 500;
/** Dossiers où l'étudiant a coupé tdf. Notés ici et pas dans le projet : un .vscode/ n'a rien à faire dans un rendu. */
const CLE_PROJETS_COUPES = 'projetsCoupes';
/** Dernière Libft ouverte : les entraînements Libft de tdf s'en servent. */
const CLE_LIBFT = 'libft';

/** Relie les morceaux : quel projet est ouvert, quoi tester, quoi afficher. */
export class Controleur implements vscode.Disposable {
  private readonly services: Services;
  private readonly installateur: Installateur;
  private readonly norme: Norme;
  private readonly barre = new BarreEtat();
  private readonly terminal = new TerminalTesteur();
  private readonly boutons = new Boutons();
  private readonly problemes = new Problemes();
  private readonly survol = new Survol();
  private readonly relecture = new Relecture();
  private readonly panneauPret = new PanneauPret();
  private readonly panneauMemoire = new PanneauMemoire();
  private readonly header = new Header42(
    (uri) => this.situer(uri),
    () => this.vue?.headers ?? [],
  );
  private readonly rendu: Rendu;
  private readonly reglages: PageDeReglages;
  private readonly atelier: Atelier;
  private readonly visualiseur: Visualiseur;
  /** Créé avec le projet : sans lui, VS Code n'affiche pas la fiole des tests à gauche. */
  private onglet: OngletTests | undefined;
  private readonly abonnements: vscode.Disposable[];
  private projet: Projet | undefined;
  /** Le projet reconnu, même si l'étudiant y a coupé tdf. */
  private reconnu: Projet | undefined;
  /** Vrai dès qu'un premier projet a été vu dans cette fenêtre. */
  private prepare = false;
  private vue: Vue | undefined;
  private course: Course | undefined;
  /** Mode watch : fonctions enregistrées, pas encore retestées. */
  private readonly aRetester = new Set<string>();
  private attenteWatch: NodeJS.Timeout | undefined;
  private pauseWatch = PAUSE_WATCH;
  private attenteRelecture: NodeJS.Timeout | undefined;
  /** Fichiers du projet changés par le terminal, git ou vim. */
  private observateur: vscode.FileSystemWatcher | undefined;
  private attenteDisque: NodeJS.Timeout | undefined;
  private readonly changesSurDisque = new Set<string>();

  constructor(services: Services) {
    this.services = services;
    this.installateur = new Installateur(
      services,
      () => this.course !== undefined || this.terminal.ouvert || this.atelier.examenOuvert,
      () => this.reconnu?.chemin,
    );
    this.norme = new Norme(services);
    this.rendu = new Rendu(services);
    this.reglages = new PageDeReglages(services.contexte, () => this.constats(), () => this.basculerProjet());
    this.atelier = new Atelier(services);
    this.visualiseur = new Visualiseur(services, (projet) => this.enregistrerLeCode(projet));
    this.abonnements = [
      this.installateur, this.norme, this.barre, this.terminal, this.boutons, this.problemes,
      this.survol, this.relecture, this.rendu, this.header, this.panneauPret, this.panneauMemoire,
      this.reglages, this.atelier, this.visualiseur,
    ];
  }

  demarrer(): void {
    const { maison, memoire } = this.services;
    this.abonnements.push(
      surveiller(maison.fichiersASurveiller, () => this.rafraichir()),
      this.installateur.surChangement(() => {
        this.rafraichir();
        void this.norme.ouvrir(this.projet, true);
        this.reglages.actualiser();
      }),
      vscode.window.onDidChangeActiveTextEditor(() => this.changerDeProjet({ siAutre: true })),
      vscode.workspace.onDidChangeWorkspaceFolders(() => this.changerDeProjet()),
      vscode.workspace.onWillSaveTextDocument(({ reason }) => {
        this.pauseWatch = reason === vscode.TextDocumentSaveReason.AfterDelay ? PAUSE_WATCH_AUTOMATIQUE : PAUSE_WATCH;
      }),
      vscode.workspace.onDidSaveTextDocument((document) => this.surEnregistrement(document)),
      vscode.workspace.onDidChangeTextDocument(({ document }) => this.surFrappe(document)),
      vscode.workspace.onDidDeleteFiles(({ files }) => {
        this.norme.oublier(files);
        this.surFichiersDeplaces();
      }),
      vscode.workspace.onDidCreateFiles(() => this.surFichiersDeplaces()),
      vscode.workspace.onDidRenameFiles(({ files }) => {
        this.norme.oublier(files.map(({ oldUri }) => oldUri));
        this.surFichiersDeplaces();
      }),
      // Un « git push » ou un fichier créé dans un autre terminal pendant ce temps.
      vscode.window.onDidChangeWindowState(({ focused }) => {
        if (focused) {
          void this.rendu.relire(this.projet);
        }
      }),
      this.rendu.surChangement(() => this.relireLeCode()),
      this.norme.surChangement(() => this.afficherPret()),
      vscode.workspace.onDidChangeConfiguration((changement) => {
        if (changement.affectsConfiguration('tdf')) {
          this.rafraichir();
          void this.rendu.relire(this.projet);
        }
        if (changement.affectsConfiguration('tdf.norminette')) {
          void this.norme.ouvrir(this.projet, true);
        }
      }),
    );
    this.changerDeProjet();
    void rendreLesAides(memoire);
  }

  dispose(): void {
    this.course?.arret.abort();
    clearTimeout(this.attenteWatch);
    clearTimeout(this.attenteRelecture);
    clearTimeout(this.attenteDisque);
    this.observateur?.dispose();
    this.onglet?.dispose();
    vscode.Disposable.from(...this.abonnements).dispose();
    toutArreter();
  }

  // ── Commandes ────────────────────────────────────────────────

  /** Le seul chemin vers tdf, pour la barre d'état, l'onglet Tests et les boutons dans le code. */
  async lancer({ fonctions, requete, arret }: Partial<Demande> = {}): Promise<void> {
    // L'étudiant passe avant le mode watch, qui reprendra après.
    const course = this.course;
    if (course?.auto) {
      this.reporter(course);
      await course.fin;
    }
    const projet = this.projet;
    if (!projet) {
      void vscode.window.showInformationMessage(this.reconnu
        ? 'tdf est coupé dans ce projet : « tdf: Activer ou couper tdf dans ce projet » le remet.'
        : 'Aucun projet reconnu ici : ouvre une Libft, un ft_printf, un get_next_line ou un push_swap.');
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
    if (!this.installateur.outilsPresents()) {
      return;
    }

    await this.courir(testeur, projet, async () => {
      await this.enregistrerLeCode(projet);
      return this.selection(projet, fonctions);
    }, { requete, arret });
  }

  /** Un lancement de bout en bout. `choisir` dit quoi tester, une fois tdf prêt. */
  private async courir(
    testeur: Testeur,
    projet: Projet,
    choisir: () => Promise<string[] | undefined>,
    { requete, arret, auto = false }: Partial<Demande> & { auto?: boolean },
  ): Promise<void> {
    let finir = () => {};
    const fin = new Promise<void>((resoudre) => { finir = resoudre; });
    const course: Course = { projet, fonctions: undefined, faits: 0, arret: new AbortController(), auto, fin };
    this.course = course;
    const ecoute = arret?.onCancellationRequested(() => course.arret.abort());
    let bilan: Bilan | undefined;
    let casses: string[] = [];
    try {
      await this.installateur.pret();
      course.fonctions = await choisir();
      (course.fonctions ?? FONCTIONS_LIBFT).forEach((nom) => this.aRetester.delete(nom));
      this.rafraichir();
      this.onglet?.commencer(course.fonctions, requete);
      ({ bilan, casses } = await this.tester(testeur, course));
    } catch (erreur) {
      if (erreur instanceof TestsArretes) {
        this.services.journal.info('Tests arrêtés.');
      } else if (auto) {
        // À chaque enregistrement, une fenêtre d'erreur serait insupportable.
        this.services.journal.error(`Mode watch : ${message(erreur)}`);
      } else {
        signaler(this.services.journal, 'Les tests n\'ont pas pu aller au bout', erreur);
      }
    } finally {
      ecoute?.dispose();
      this.course = undefined;
      this.rafraichir();
      // Un autre projet a pu être ouvert entre-temps : l'onglet ne montre plus ces tests.
      this.onglet?.terminer(this.projet?.chemin === projet.chemin ? bilan : undefined, course.fonctions);
      finir();
      this.retesterBientot();
    }
    if (auto) {
      // Un code à moitié écrit ne compile pas : ce n'est pas une régression.
      casses = casses.filter((nom) => this.vue?.test(nom)?.type !== 'COMPIL');
    }
    if (casses.length > 0 && estActif('alertes')) {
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

  /** Va à la fonction et ouvre sa bulle : les cas qui échouent, l'attendu et l'obtenu. */
  async voirEchec(nom: string): Promise<void> {
    const definition = this.vue?.definitions.get(nom);
    if (!definition) {
      return;
    }
    const editeur = await vscode.window.showTextDocument(adresse(definition.chemin));
    const colonne = Math.max(0, editeur.document.lineAt(definition.ligne).text.indexOf(nom));
    const place = new vscode.Position(definition.ligne, colonne);
    editeur.selection = new vscode.Selection(place, place);
    editeur.revealRange(new vscode.Range(place, place), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
    // Sans la bulle, le détail est dans les résultats de l'onglet Tests.
    await vscode.commands.executeCommand(estActif('survol') ? 'editor.action.showHover' : 'workbench.panel.testResults.view.focus');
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

  /** Examen blanc ou reprise de celui qui est gardé, avec le vrai examshell de tdf. */
  async passerUnExamen(): Promise<void> {
    const testeur = await this.testeurPret();
    if (!testeur) {
      return;
    }
    try {
      await this.atelier.passerUnExamen(testeur, this.exercices(testeur));
    } catch (erreur) {
      signaler(this.services.journal, 'L\'examen ne démarre pas', erreur);
    }
  }

  async sEntrainer(): Promise<void> {
    const testeur = await this.testeurPret();
    if (testeur) {
      await this.atelier.sEntrainer(this.exercices(testeur));
    }
  }

  async voirLesPiles(): Promise<void> {
    if (this.projet?.module === 'push_swap') {
      await this.visualiseur.ouvrir(this.projet);
    } else {
      void vscode.window.showInformationMessage('Ouvre ton push_swap pour le voir pas à pas.');
    }
  }

  /** tdf installé et à jour, ou undefined si l'étudiant ne l'installe pas. */
  private async testeurPret(): Promise<Testeur | undefined> {
    if (!this.installateur.testeur() && !(await this.installateur.installer())) {
      return undefined;
    }
    if (!this.installateur.outilsPresents()) {
      return undefined;
    }
    await this.installateur.pret();
    return this.installateur.testeur();
  }

  private exercices(testeur: Testeur): Exercices {
    const { norminette, memoire } = this.services;
    const commande = norminette.trouver();
    return new Exercices(testeur, { dossierNorminette: commande && dirname(commande), libft: memoire.get<string>(CLE_LIBFT) });
  }

  async installer(): Promise<void> {
    if (await this.installateur.installer()) {
      await this.proposerLesTests();
    }
  }

  mettreAJour(): Promise<void> {
    return this.installateur.mettreAJour();
  }

  /** Coupe tdf dans ce projet seulement, ou le remet. Rien n'est écrit dans le projet. */
  async basculerProjet(): Promise<void> {
    const projet = this.reconnu;
    if (!projet) {
      void vscode.window.showInformationMessage('Aucun projet de tdf ici : il n\'y a rien à couper.');
      return;
    }
    const { memoire } = this.services;
    const coupes = memoire.get<string[]>(CLE_PROJETS_COUPES, []);
    const couper = !coupes.includes(projet.chemin);
    await memoire.update(CLE_PROJETS_COUPES, couper ? [...coupes, projet.chemin] : coupes.filter((chemin) => chemin !== projet.chemin));
    if (couper) {
      this.course?.arret.abort();
    }
    this.changerDeProjet();
    if (couper) {
      const remettre = 'Remettre';
      const choix = await vscode.window.showInformationMessage(`tdf est coupé dans ${NOMS[projet.module]}. Tes autres projets ne changent pas.`, remettre);
      if (choix === remettre && this.estCoupe(projet)) {
        await this.basculerProjet();
      }
    }
  }

  private estCoupe({ chemin }: Projet): boolean {
    return this.services.memoire.get<string[]>(CLE_PROJETS_COUPES, []).includes(chemin);
  }

  ouvrirReglages(): void {
    this.reglages.ouvrir();
  }

  insererHeader(): Promise<void> {
    return this.header.inserer();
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
    const lignes = enLignes((ligne) => journal.appendLine(ligne));
    const contenu = await lancerTests({
      testeur,
      projet,
      maison,
      fonctions,
      dossierNorminette: commandeNorminette && dirname(commandeNorminette),
      traceur: this.services.traceur,
      signal: course.arret.signal,
      surSortie: (texte) => lignes.ajouter(texte),
      surAvance: (bilan) => this.avancer(course, bilan),
    }).finally(() => lignes.vider());
    if (fonctions) {
      depot.completer(projet, { contenu, date });
    } else {
      depot.enregistrer(projet, { contenu, date });
    }
    const bilan = depot.lire(projet)!.bilan;
    journal.info(`Résultat : ${bilan.ok}/${bilan.total}`);
    return { bilan, casses: avant ? regressions(avant, bilan) : [] };
  }

  // ── Mode watch ───────────────────────────────────────────────

  basculerWatch(): Promise<void> {
    return changer('tdf', 'watch', !estActif('watch'));
  }

  /** Arrête un test du mode watch. Ses fonctions repassent dans la file. */
  private reporter(course: Course): void {
    course.fonctions?.forEach((nom) => this.aRetester.add(nom));
    course.arret.abort();
  }

  private surveillerFonction(chemin: string): void {
    const nom = basename(chemin, '.c');
    if (estActif('watch') && this.projet?.module === 'libft' && chemin.endsWith('.c') && FONCTIONS_LIBFT.includes(nom)) {
      this.aRetester.add(nom);
      // Ce test porte sur l'ancien code : inutile de l'attendre.
      if (this.course?.auto && this.course.fonctions?.includes(nom)) {
        this.reporter(this.course);
      }
      this.retesterBientot();
    }
  }

  private retesterBientot(): void {
    clearTimeout(this.attenteWatch);
    if (this.aRetester.size > 0) {
      this.attenteWatch = setTimeout(() => void this.retester(), this.pauseWatch);
    }
  }

  /** Si des tests tournent déjà, ils rappellent cette méthode en finissant. */
  private async retester(): Promise<void> {
    const projet = this.projet;
    const testeur = this.installateur.testeur();
    if (this.course) {
      return;
    }
    const fonctions = [...this.aRetester].filter((nom) => this.vue?.definitions.has(nom));
    this.aRetester.clear();
    if (projet?.module === 'libft' && testeur && estActif('watch') && fonctions.length > 0) {
      await this.courir(testeur, projet, () => Promise.resolve(fonctions), { auto: true });
    }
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
      this.onglet?.avancer(bilan);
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

  /** Au premier projet ouvert, en arrière-plan. Une fenêtre sans projet de 42 ne télécharge et ne demande rien. */
  private async preparer(): Promise<void> {
    const testeur = this.installateur.testeur();
    this.services.journal.info(testeur ? `tdf ${version(testeur)} dans ${testeur.racine}` : 'tdf n\'est pas installé');
    if (testeur) {
      await this.installateur.mettreAJourSiBesoin(testeur);
    } else if (await this.installateur.proposer()) {
      await this.proposerLesTests();
    }
  }

  private async proposerLesTests(): Promise<void> {
    const lancer = 'Lancer les tests';
    if (this.projet && (await vscode.window.showInformationMessage('Le testeur des fous est installé.', lancer)) === lancer) {
      await this.lancer();
    }
  }

  /** Au premier enregistrement, et pas au démarrage : VS Code cache les questions posées pendant qu'il s'ouvre. */
  private async proposerNorminette(): Promise<void> {
    if (this.projet && this.norme.active) {
      await this.installateur.proposerNorminette();
    }
  }

  private constats(): Constats {
    const testeur = this.installateur.testeur();
    const identite = this.header.identiteTrouvee();
    const voisine = extensionQuiFaitDeja('norminette');
    const autreHeader = extensionQuiFaitDeja('header');
    return {
      projet: this.reconnu && { nom: NOMS[this.reconnu.module], actif: this.projet !== undefined },
      trouves: { login: identite?.login, email: identite?.mail },
      infos: [
        testeur ? `tdf ${version(testeur)}, ${testeur.gere ? 'installé par l\'extension' : `dans ${testeur.racine}`}` : 'tdf n\'est pas installé',
        this.services.norminette.trouver() ? 'Norminette installée' : 'Norminette pas installée',
        ...(voisine ? [`« ${voisine} » souligne déjà la norme : tdf ne le fait pas en double`] : []),
        ...(autreHeader ? [`« ${autreHeader} » s'occupe déjà du header 42`] : []),
      ],
    };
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
    const actuel = this.reconnu && projetDans(this.reconnu.chemin);
    if (actuel && dossiers.map(({ uri }) => cheminReel(uri)).some((dossier) => dossier && estDans(actuel.chemin, dossier))) {
      return actuel;
    }
    for (const { uri } of dossiers) {
      const projet = premierProjet(uri.fsPath);
      if (projet) {
        return projet;
      }
    }
    return undefined;
  }

  private situer(uri: vscode.Uri): 'projet' | 'coupé' | 'ailleurs' {
    const chemin = cheminReel(uri);
    if (this.estDuProjet(chemin)) {
      return 'projet';
    }
    return chemin && this.reconnu && !this.projet && estDans(chemin, this.reconnu.chemin) ? 'coupé' : 'ailleurs';
  }

  private estDuProjet(chemin: string | undefined): boolean {
    return chemin !== undefined && this.projet !== undefined && estDans(chemin, this.projet.chemin);
  }

  /** `siAutre` : ne rien refaire si le projet est toujours le même. */
  private changerDeProjet({ siAutre = false } = {}): void {
    const avant = this.projet?.chemin;
    const reconnuAvant = this.reconnu?.chemin;
    try {
      this.reconnu = this.chercherProjet();
      this.projet = this.reconnu && !this.estCoupe(this.reconnu) ? this.reconnu : undefined;
    } catch (erreur) {
      this.services.journal.warn(`Recherche du projet : ${message(erreur)}`);
      this.reconnu = undefined;
      this.projet = undefined;
    }
    if (siAutre && this.prepare && this.projet?.chemin === avant && this.reconnu?.chemin === reconnuAvant) {
      return;
    }
    this.rafraichir();
    void this.norme.ouvrir(this.projet);
    if (this.projet?.chemin !== avant) {
      this.aRetester.clear();
      this.observer();
      void this.rendu.relire(this.projet);
      this.reglages.actualiser();
      if (this.projet?.module === 'libft') {
        void this.services.memoire.update(CLE_LIBFT, this.projet.chemin);
      }
    }
    if (this.projet && !this.prepare) {
      this.prepare = true;
      void this.preparer();
    }
  }

  /** Suit les fichiers du projet changés en dehors de l'éditeur. */
  private observer(): void {
    this.observateur?.dispose();
    this.observateur = undefined;
    this.changesSurDisque.clear();
    const projet = this.projet;
    if (!projet) {
      return;
    }
    const observateur = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.file(projet.chemin), '**'));
    const surChangement = (uri: vscode.Uri) => {
      // .git a sa propre surveillance, et la compilation fabrique des dizaines de .o.
      if (uri.path.includes('/.git/') || estProduit(uri.path)) {
        return;
      }
      this.changesSurDisque.add(uri.fsPath);
      clearTimeout(this.attenteDisque);
      this.attenteDisque = setTimeout(() => this.relireLeDisque(), PAUSE_DISQUE);
    };
    observateur.onDidChange(surChangement);
    observateur.onDidCreate(surChangement);
    observateur.onDidDelete(surChangement);
    this.observateur = observateur;
  }

  private relireLeDisque(): void {
    const changes = [...this.changesSurDisque];
    this.changesSurDisque.clear();
    this.norme.oublier(changes.filter((chemin) => !existsSync(chemin)).map(adresse));
    this.surFichiersDeplaces();
    void this.norme.verifier((this.vue?.fichiers ?? []).map(({ chemin }) => chemin).filter((chemin) => changes.includes(chemin)));
  }

  private surFichiersDeplaces(): void {
    this.changerDeProjet();
    void this.rendu.relire(this.projet);
  }

  private surFrappe(document: vscode.TextDocument): void {
    if (document.languageId !== 'c' || !this.estDuProjet(cheminReel(document.uri))) {
      return;
    }
    if (this.pauseWatch === PAUSE_WATCH_AUTOMATIQUE) {
      this.retesterBientot();
    }
    clearTimeout(this.attenteRelecture);
    this.attenteRelecture = setTimeout(() => this.relireLeCode(), PAUSE_RELECTURE);
  }

  private relireLeCode(): void {
    this.relecture.afficher(this.projet?.module, this.rendu.aRelire);
    this.afficherPret();
  }

  private surEnregistrement(document: vscode.TextDocument): void {
    const chemin = cheminReel(document.uri);
    if (!chemin || !estDuCode(basename(chemin))) {
      return;
    }
    // Un Makefile ou un libft.h tout neuf peut faire apparaître un projet.
    this.changerDeProjet();
    if (this.estDuProjet(chemin)) {
      void this.norme.verifier([chemin]);
      void this.rendu.relire(this.projet);
      this.surveillerFonction(chemin);
      void this.proposerNorminette();
    }
  }

  private async enregistrerLeCode(projet: Projet): Promise<void> {
    const modifies = vscode.workspace.textDocuments.filter(
      (document) => document.isDirty && estDans(cheminReel(document.uri) ?? '', projet.chemin),
    );
    await Promise.all(modifies.map((document) => document.save()));
  }

  private rafraichir(): void {
    try {
      this.vue = this.photographier();
      const course = this.courseAffichee();
      this.afficherLaBarre();
      if (this.vue) {
        this.onglet ??= new OngletTests((demande) => this.lancer(demande));
        this.onglet.afficher(this.vue);
      } else if (!this.course) {
        this.onglet?.dispose();
        this.onglet = undefined;
      }
      this.boutons.afficher(this.vue, course && (course.fonctions ? new Set(course.fonctions) : 'tout'));
      this.problemes.afficher(this.vue);
      this.survol.afficher(this.vue);
      this.panneauMemoire.afficher(this.vue);
      this.afficherPret();
      this.annoncerLeContexte();
    } catch (erreur) {
      this.services.journal.error(`Affichage : ${message(erreur)}`);
    }
  }

  /** Dit à package.json quels boutons et quelles commandes montrer. Sans projet : presque rien. */
  private annoncerLeContexte(): void {
    const contexte = {
      projet: this.projet?.module,
      reconnu: this.reconnu !== undefined,
      teste: this.vue?.bilan !== undefined,
      enCours: this.course !== undefined,
      installe: this.installateur.testeur() !== undefined,
    };
    for (const [nom, valeur] of Object.entries(contexte)) {
      void vscode.commands.executeCommand('setContext', `tdf.${nom}`, valeur);
    }
  }

  private afficherPret(): void {
    const vue = this.vue;
    if (!vue) {
      this.panneauPret.afficher(undefined);
      return;
    }
    const { chemin: racine, module } = vue.projet;
    const { parasites, oublies, git } = this.rendu;
    this.panneauPret.afficher(preparer({
      module,
      racine,
      bilan: vue.bilan,
      perime: vue.perime,
      situer: (test) => vue.endroit(test) ?? vue.definitions.get(test.nom),
      trouver: (nom) => vue.fichiers.find(({ chemin }) => basename(chemin) === nom)?.chemin ?? [join(racine, nom)].find(existsSync),
      fuitesVerifiees: !vue.bilan || fuitesVerifiees(vue.bilan, process.platform === 'darwin'),
      norme: !this.norme.active ? 'coupée' : this.services.norminette.trouver() ? this.norme.erreurs : 'absente',
      remarques: this.relecture.remarques,
      parasites,
      oublies,
      git,
    }));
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
      watch: this.vue.projet.module === 'libft' ? estActif('watch') : undefined,
    };
    this.barre.afficher(etat, this.services.maison.daltonien);
  }
}
