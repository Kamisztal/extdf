import { readdirSync, realpathSync } from 'node:fs';
import { basename, join } from 'node:path';
import * as vscode from 'vscode';
import { lireBilan } from './noyau/bilan.ts';
import { dateDuCode, estDuCode } from './noyau/code.ts';
import { estDans, NOMS, projetDans, projetDuFichier, type Projet } from './noyau/projet.ts';
import type { Depot } from './tdf/depot.ts';
import { version, type Installation, type Testeur } from './tdf/installation.ts';
import { lancerTests, TestsArretes } from './tdf/lanceur.ts';
import type { Maison } from './tdf/maison.ts';
import { surveiller } from './tdf/surveillance.ts';
import { BarreEtat } from './ui/barreEtat.ts';
import type { Etat } from './ui/presentation.ts';
import { TerminalTesteur } from './ui/terminal.ts';

interface Services {
  journal: vscode.LogOutputChannel;
  memoire: vscode.Memento;
  installation: Installation;
  maison: Maison;
  depot: Depot;
}

interface Course {
  projet: Projet;
  faits: number;
  arret: AbortController;
}

const JOUR = 24 * 60 * 60 * 1000;
const CLE_MISE_A_JOUR = 'derniereMiseAJour';
const CLE_PROPOSE = 'installationProposee';

function message(erreur: unknown): string {
  return erreur instanceof Error ? erreur.message : String(erreur);
}

/** Relie les morceaux : quel projet est ouvert, quel testeur utiliser, quoi afficher. */
export class Controleur implements vscode.Disposable {
  private readonly services: Services;
  private readonly barre = new BarreEtat();
  private readonly terminal = new TerminalTesteur();
  private readonly abonnements: vscode.Disposable[] = [this.barre, this.terminal];
  private projet: Projet | undefined;
  private course: Course | undefined;
  private telechargement: AbortController | undefined;
  private miseAJour: Promise<void> | undefined;

  constructor(services: Services) {
    this.services = services;
  }

  demarrer(): void {
    const { maison, journal } = this.services;
    this.abonnements.push(
      surveiller(maison.fichiersASurveiller, () => this.rafraichir()),
      vscode.window.onDidChangeActiveTextEditor(() => this.changerDeProjet()),
      vscode.workspace.onDidChangeWorkspaceFolders(() => this.changerDeProjet()),
      vscode.workspace.onDidSaveTextDocument((document) => this.surEnregistrement(document)),
      vscode.workspace.onDidChangeConfiguration((changement) => {
        if (changement.affectsConfiguration('tdf')) {
          this.rafraichir();
        }
      }),
    );
    this.changerDeProjet();

    const testeur = this.testeur();
    journal.info(testeur ? `tdf ${version(testeur)} dans ${testeur.racine}` : 'tdf n\'est pas installé');
    // En arrière-plan : VS Code n'attend ni le réseau, ni la réponse à la question.
    if (testeur) {
      void this.mettreAJourSiBesoin(testeur);
    } else if (this.projet) {
      void this.proposerInstallation();
    }
  }

  dispose(): void {
    this.course?.arret.abort();
    this.telechargement?.abort();
    vscode.Disposable.from(...this.abonnements).dispose();
  }

  // ── Commandes ────────────────────────────────────────────────

  async lancerTests(): Promise<void> {
    const { journal, maison, depot } = this.services;
    const projet = this.projet;

    if (!projet) {
      void vscode.window.showInformationMessage('Aucun projet reconnu ici : ouvre une Libft, un ft_printf, un get_next_line ou un push_swap.');
      return;
    }
    if (this.course) {
      await this.arreterTests();
      return;
    }
    const testeur = this.testeur();
    if (!testeur) {
      await this.installer();
      return;
    }

    const course: Course = { projet, faits: 0, arret: new AbortController() };
    this.course = course;
    this.rafraichir();
    try {
      await this.miseAJour;
      await this.enregistrerLeCode(projet);
      journal.info(`Tests de ${NOMS[projet.module]} dans ${projet.chemin}`);
      // L'heure de départ : du code modifié pendant les tests n'a pas été testé.
      const date = new Date();
      const contenu = await lancerTests({
        testeur,
        projet,
        maison,
        signal: course.arret.signal,
        surSortie: (texte) => journal.append(texte),
        surAvance: (faits) => {
          if (faits !== course.faits) {
            course.faits = faits;
            this.rafraichir();
          }
        },
      });
      depot.enregistrer(projet, { contenu, date });
      const { ok, total } = lireBilan(projet.module, contenu);
      journal.info(`Résultat : ${ok}/${total}`);
    } catch (erreur) {
      if (erreur instanceof TestsArretes) {
        journal.info('Tests arrêtés.');
      } else {
        this.signaler('Les tests n\'ont pas pu aller au bout', erreur);
      }
    } finally {
      this.course = undefined;
      this.rafraichir();
    }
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

  async ouvrirTesteur(): Promise<void> {
    const testeur = this.testeur();
    if (!testeur) {
      await this.installer();
      return;
    }
    await this.miseAJour;
    this.terminal.ouvrir(testeur, this.projet);
  }

  async installer(): Promise<void> {
    const { journal, installation } = this.services;
    const existant = this.testeur();
    if (existant) {
      void vscode.window.showInformationMessage(`Le testeur des fous ${version(existant)} est déjà installé.`);
      return;
    }
    if (this.reglage()) {
      void vscode.window.showWarningMessage('Le réglage « tdf.dossierTesteur » ne mène pas au testeur des fous. Corrige-le ou vide-le.');
      return;
    }
    if (this.telechargement) {
      return;
    }
    this.telechargement = new AbortController();
    this.rafraichir();
    try {
      await installation.installer(this.telechargement.signal);
      await this.services.memoire.update(CLE_MISE_A_JOUR, Date.now());
      const testeur = this.testeur();
      journal.info(`tdf ${testeur ? version(testeur) : ''} installé`);
    } catch (erreur) {
      this.signaler('L\'installation du testeur a échoué', erreur);
      return;
    } finally {
      this.telechargement = undefined;
      this.rafraichir();
    }
    if (this.projet) {
      const lancer = 'Lancer les tests';
      const choix = await vscode.window.showInformationMessage('Le testeur des fous est installé.', lancer);
      if (choix === lancer) {
        await this.lancerTests();
      }
    }
  }

  async mettreAJour(): Promise<void> {
    const testeur = this.testeur();
    if (!testeur) {
      await this.installer();
      return;
    }
    if (this.course || this.terminal.ouvert) {
      void vscode.window.showInformationMessage('Le testeur est en cours d\'utilisation : ferme-le, puis relance la mise à jour.');
      return;
    }
    try {
      await this.tirer(testeur);
      void vscode.window.showInformationMessage(`Le testeur des fous est à jour (${version(testeur)}).`);
    } catch (erreur) {
      this.signaler('La mise à jour du testeur a échoué', erreur);
    }
  }

  // ── Testeur ──────────────────────────────────────────────────

  private reglage(): string {
    return vscode.workspace.getConfiguration('tdf').get('dossierTesteur', '').trim();
  }

  private testeur(): Testeur | undefined {
    return this.services.installation.trouver(this.reglage());
  }

  private async proposerInstallation(): Promise<void> {
    const { memoire } = this.services;
    // Une seule fois : ensuite, « Installer tdf » reste visible dans la barre d'état.
    if (memoire.get(CLE_PROPOSE)) {
      return;
    }
    await memoire.update(CLE_PROPOSE, true);
    const installer = 'Installer';
    const choix = await vscode.window.showInformationMessage(
      'Le testeur des fous n\'est pas installé. L\'extension peut le télécharger depuis GitHub, dans son propre dossier.',
      installer,
      'Plus tard',
    );
    if (choix === installer) {
      await this.installer();
    }
  }

  private async mettreAJourSiBesoin(testeur: Testeur): Promise<void> {
    const { memoire, journal } = this.services;
    const auto = vscode.workspace.getConfiguration('tdf').get('miseAJourAuto', true);
    if (!auto || !testeur.gere || Date.now() - memoire.get(CLE_MISE_A_JOUR, 0) < JOUR || this.course || this.terminal.ouvert) {
      return;
    }
    try {
      await this.tirer(testeur);
    } catch (erreur) {
      // Hors ligne, par exemple : la version installée marche toujours, inutile de déranger.
      journal.warn(`Mise à jour de tdf impossible : ${message(erreur)}`);
    }
  }

  /** Les tests et le terminal attendent `miseAJour` : tdf ne change jamais pendant qu'il tourne. */
  private async tirer(testeur: Testeur): Promise<void> {
    const { installation, memoire, journal } = this.services;
    const avant = version(testeur);
    const tirage = installation.mettreAJour(testeur);
    this.miseAJour = tirage.catch(() => undefined);
    try {
      await tirage;
    } finally {
      this.miseAJour = undefined;
    }
    await memoire.update(CLE_MISE_A_JOUR, Date.now());
    const apres = version(testeur);
    journal.info(avant === apres ? `tdf ${apres} est à jour` : `tdf mis à jour : ${avant} → ${apres}`);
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
  }

  private surEnregistrement(document: vscode.TextDocument): void {
    if (document.uri.scheme === 'file' && estDuCode(basename(document.uri.fsPath))) {
      // Un Makefile ou un libft.h tout neuf peut faire apparaître un projet.
      this.changerDeProjet();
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
      this.barre.afficher(this.etat(), this.services.maison.daltonien);
    } catch (erreur) {
      this.services.journal.error(`Affichage : ${message(erreur)}`);
    }
  }

  private etat(): Etat | undefined {
    const { depot, maison, journal } = this.services;
    const projet = this.projet;
    if (!projet) {
      return undefined;
    }
    const enCours = this.course?.projet.chemin === projet.chemin ? this.course : undefined;
    if (!enCours && depot.synchroniser(projet, maison)) {
      journal.info(`Nouveau résultat de tdf pour ${NOMS[projet.module]}`);
    }
    const score = depot.lire(projet);
    return {
      projet,
      testeurInstalle: this.testeur() !== undefined,
      installation: this.telechargement !== undefined,
      enCours,
      score,
      perime: score !== undefined && dateDuCode(projet.chemin) > score.date.getTime(),
    };
  }

  private signaler(titre: string, erreur: unknown): void {
    const { journal } = this.services;
    journal.error(`${titre} : ${message(erreur)}`);
    const voir = 'Voir le journal';
    void vscode.window.showErrorMessage(`${titre} : ${message(erreur)}`, voir).then((choix) => {
      if (choix === voir) {
        journal.show();
      }
    });
  }
}
