import * as vscode from 'vscode';
import { estActif, texteDe } from './reglages.ts';
import { message, signaler, type Services } from './services.ts';
import { CloneAbime, tropAncien, version, VERSION_MINIMALE, type Testeur } from './tdf/installation.ts';
import { empechement } from './tdf/outils.ts';

const JOUR = 24 * 60 * 60 * 1000;
const CLE_MISE_A_JOUR = 'derniereMiseAJour';
const CLE_PROPOSE = 'installationProposee';
const CLE_NORMINETTE_PROPOSEE = 'norminetteProposee';
/** Testeurs trouvés à côté d'un projet, que l'étudiant a accepté de lancer. */
const CLE_VOISINS = 'testeursAcceptes';

/** Installe et met à jour tdf et la norminette, en demandant toujours avant d'installer. */
export class Installateur implements vscode.Disposable {
  private readonly services: Services;
  /** Vrai quand tdf tourne : ce n'est pas le moment d'y toucher. */
  private readonly occupe: () => boolean;
  /** Dossier du projet ouvert : un testeur est souvent cloné juste à côté. */
  private readonly projet: () => string | undefined;
  private readonly changement = new vscode.EventEmitter<void>();
  private telechargement: { fin: Promise<unknown>; arret: AbortController } | undefined;
  private miseAJour: { fin: Promise<void>; arret: AbortController } | undefined;
  private norminetteEnCours = false;
  private previent = false;
  /** Questions déjà posées dans cette fenêtre : une bulle fermée sans répondre ne revient pas tout de suite. */
  private readonly posees = new Set<string>();

  /** Une installation commence ou se termine. */
  readonly surChangement = this.changement.event;

  constructor(services: Services, occupe: () => boolean, projet: () => string | undefined) {
    this.services = services;
    this.occupe = occupe;
    this.projet = projet;
  }

  /** Vrai pendant le téléchargement de tdf. */
  get enCours(): boolean {
    return this.telechargement !== undefined;
  }

  testeur(): Testeur | undefined {
    return this.services.installation.trouver(this.reglage(), this.projet(), this.services.memoire.get<string[]>(CLE_VOISINS, []));
  }

  /** À attendre avant de lancer tdf : il ne change jamais pendant qu'il tourne. */
  async pret(): Promise<void> {
    await this.telechargement?.fin;
    const testeur = this.testeur();
    // L'étudiant n'attend pas le réseau : la version installée suffit, la mise à jour reviendra.
    if (testeur && !tropAncien(testeur)) {
      this.miseAJour?.arret.abort();
    }
    await this.miseAJour?.fin;
    if (testeur && tropAncien(testeur)) {
      await this.rajeunir(testeur);
    }
  }

  /** Dit ce qui manque sur cet ordinateur, s'il manque quelque chose. Rend vrai quand tdf peut travailler. */
  outilsPresents(): boolean {
    const manque = empechement();
    if (manque) {
      this.services.journal.warn(manque);
      void vscode.window.showWarningMessage(manque);
    }
    return !manque;
  }

  dispose(): void {
    this.telechargement?.arret.abort();
    this.miseAJour?.arret.abort();
    this.changement.dispose();
  }

  // ── tdf ──────────────────────────────────────────────────────

  /** Rend vrai quand tdf vient d'être installé. */
  async installer(): Promise<boolean> {
    const existant = this.testeur();
    if (existant) {
      void vscode.window.showInformationMessage(`Le testeur des fous ${version(existant)} est déjà installé.`);
      return false;
    }
    if (this.reglage()) {
      void vscode.window.showWarningMessage('Le réglage « tdf.dossierTesteur » ne mène pas au testeur des fous. Corrige-le ou vide-le.');
      return false;
    }
    const voisin = this.services.installation.voisin(this.projet());
    if (voisin) {
      const choix = await this.choisirVoisin(voisin);
      if (choix !== 'télécharger') {
        return choix === 'utiliser';
      }
    }
    return this.telecharger();
  }

  /** Un testeur est déjà sur cet ordinateur, à côté du projet : l'étudiant dit s'il est bien à lui. */
  private async choisirVoisin(voisin: string): Promise<'utiliser' | 'télécharger' | undefined> {
    const utiliser = 'Utiliser celui-là';
    const telecharger = 'En télécharger un';
    const choix = await vscode.window.showInformationMessage(`Un testeur des fous est déjà là : ${voisin}. Il sera lancé sur ton code.`, utiliser, telecharger);
    const { memoire } = this.services;
    if (choix) {
      await memoire.update(CLE_PROPOSE, true);
    }
    if (choix !== utiliser) {
      return choix === telecharger ? 'télécharger' : undefined;
    }
    await memoire.update(CLE_VOISINS, [...memoire.get<string[]>(CLE_VOISINS, []), voisin]);
    this.changement.fire();
    return 'utiliser';
  }

  /** Clone tdf, ou remplace un clone abîmé. Le travail de l'étudiant est gardé. */
  private async telecharger(): Promise<boolean> {
    const { journal, installation, memoire } = this.services;
    if (this.telechargement || !this.outilsPresents()) {
      return false;
    }
    const arret = new AbortController();
    const clonage = installation.installer(arret.signal);
    this.telechargement = { fin: clonage.catch(() => undefined), arret };
    this.changement.fire();
    try {
      await clonage;
      await memoire.update(CLE_MISE_A_JOUR, Date.now());
      const testeur = this.testeur();
      journal.info(`tdf ${testeur ? version(testeur) : ''} installé`);
      return true;
    } catch (erreur) {
      signaler(journal, 'L\'installation du testeur a échoué', erreur);
      return false;
    } finally {
      this.telechargement = undefined;
      this.changement.fire();
    }
  }

  /** Un tdf trop ancien peut écrire ses résultats autrement. Celui de l'étudiant n'est jamais modifié : on le prévient. */
  private async rajeunir(testeur: Testeur): Promise<void> {
    const { journal } = this.services;
    if (testeur.gere) {
      try {
        await this.tirer(testeur);
        return;
      } catch (erreur) {
        journal.warn(`Mise à jour de tdf impossible : ${message(erreur)}`);
        if (erreur instanceof CloneAbime) {
          void this.reparer(erreur);
          return;
        }
      }
    }
    if (!this.previent) {
      this.previent = true;
      void vscode.window.showWarningMessage(
        `Ton testeur des fous est en version ${version(testeur)} et l'extension attend la ${VERSION_MINIMALE} ou plus : des résultats peuvent manquer. Mets-le à jour avec « tdf maj ».`,
      );
    }
  }

  /** Une seule fois : ensuite, « Installer tdf » reste visible dans la barre d'état. */
  async proposer(): Promise<boolean> {
    if (this.services.installation.voisin(this.projet())) {
      // Sa propre question suffit.
      return !this.services.memoire.get(CLE_PROPOSE) && this.installer();
    }
    return (await this.demander(
      CLE_PROPOSE,
      'Le testeur des fous n\'est pas installé. L\'extension peut le télécharger depuis GitHub, dans son propre dossier.',
    )) && this.installer();
  }

  async mettreAJour(): Promise<void> {
    const testeur = this.testeur();
    if (!testeur) {
      await this.installer();
      return;
    }
    if (this.occupe()) {
      void vscode.window.showInformationMessage('Le testeur est en cours d\'utilisation : ferme-le, puis relance la mise à jour.');
      return;
    }
    // Celle du matin, en arrière-plan, est peut-être encore en route.
    await this.miseAJour?.fin;
    try {
      await this.tirer(testeur);
      void vscode.window.showInformationMessage(`Le testeur des fous est à jour (${version(testeur)}).`);
    } catch (erreur) {
      if (erreur instanceof CloneAbime) {
        await this.reparer(erreur);
      } else {
        signaler(this.services.journal, 'La mise à jour du testeur a échoué', erreur);
      }
    }
  }

  /** Une fois par jour, en arrière-plan. */
  async mettreAJourSiBesoin(testeur: Testeur): Promise<void> {
    const { memoire, journal } = this.services;
    if (!estActif('miseAJourAuto') || !testeur.gere || Date.now() - memoire.get(CLE_MISE_A_JOUR, 0) < JOUR || this.occupe()) {
      return;
    }
    try {
      await this.tirer(testeur);
    } catch (erreur) {
      // Hors ligne, par exemple : la version installée marche toujours, inutile de déranger.
      journal.warn(`Mise à jour de tdf impossible : ${message(erreur)}`);
      if (erreur instanceof CloneAbime) {
        await this.reparer(erreur);
      }
    }
  }

  /** Attendre n'arrangera rien : sans cette question, tdf resterait vieux sans que personne le sache. */
  private async reparer(erreur: CloneAbime): Promise<void> {
    const reinstaller = 'Réinstaller';
    const choix = await vscode.window.showWarningMessage(
      `tdf ne peut plus se mettre à jour : ${message(erreur)}. Le réinstaller garde tes exercices et ta progression.`, reinstaller,
    );
    if (choix !== reinstaller) {
      return;
    }
    if (this.occupe()) {
      void vscode.window.showInformationMessage('Le testeur est en cours d\'utilisation : ferme-le, puis relance la mise à jour.');
    } else if (await this.telecharger()) {
      void vscode.window.showInformationMessage('Le testeur des fous est réinstallé.');
    }
  }

  // ── Norminette ───────────────────────────────────────────────

  async proposerNorminette(): Promise<void> {
    if (this.services.norminette.trouver()) {
      return;
    }
    const oui = await this.demander(
      CLE_NORMINETTE_PROPOSEE,
      'La norminette n\'est pas installée. L\'extension peut l\'installer dans son propre dossier pour souligner les erreurs de norme.',
    );
    if (oui) {
      await this.installerNorminette();
    }
  }

  async installerNorminette(): Promise<void> {
    const { norminette, journal } = this.services;
    if (this.norminetteEnCours) {
      return;
    }
    this.norminetteEnCours = true;
    try {
      await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: 'Installation de la norminette...' },
        () => norminette.installer(),
      );
      journal.info(`Norminette installée : ${norminette.trouver()}`);
      void vscode.window.showInformationMessage('La norminette est prête : les erreurs de norme sont soulignées à chaque enregistrement.');
    } catch (erreur) {
      signaler(journal, 'L\'installation de la norminette a échoué', erreur);
    } finally {
      this.norminetteEnCours = false;
      this.changement.fire();
    }
  }

  // ── Outils ───────────────────────────────────────────────────

  private reglage(): string {
    return texteDe('dossierTesteur');
  }

  /** Pose la question jusqu'à une vraie réponse, une fois par fenêtre au plus. */
  private async demander(cle: string, question: string): Promise<boolean> {
    const { memoire } = this.services;
    if (memoire.get(cle) || this.posees.has(cle)) {
      return false;
    }
    this.posees.add(cle);
    const installer = 'Installer';
    const choix = await vscode.window.showInformationMessage(question, installer, 'Plus tard');
    if (choix) {
      await memoire.update(cle, true);
    }
    return choix === installer;
  }

  private async tirer(testeur: Testeur): Promise<void> {
    const { installation, memoire, journal } = this.services;
    const avant = version(testeur);
    const arret = new AbortController();
    const tirage = installation.mettreAJour(testeur, arret.signal);
    this.miseAJour = { fin: tirage.catch(() => undefined), arret };
    try {
      await tirage;
    } finally {
      this.miseAJour = undefined;
    }
    await memoire.update(CLE_MISE_A_JOUR, Date.now());
    const apres = version(testeur);
    journal.info(avant === apres ? `tdf ${apres} est à jour` : `tdf mis à jour : ${avant} → ${apres}`);
  }
}
