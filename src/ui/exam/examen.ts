import { realpathSync } from 'node:fs';
import { join } from 'node:path';
import * as vscode from 'vscode';
import { duree, lireSujet, type Session } from '../../noyau/exam.ts';
import { message, type Services } from '../../services.ts';
import type { Exercices } from '../../tdf/exercices.ts';
import type { Testeur } from '../../tdf/installation.ts';
import { surveiller } from '../../tdf/surveillance.ts';
import { couperLesAides, rendreLesAides } from './conditions.ts';
import { enregistrerDans, fermerLesOnglets, ouvrirLesFichiers } from './fichiers.ts';
import type { EtatDeLExercice } from './page.ts';

const URGENT = 30 * 60 * 1000;
const DERNIER_NIVEAU = 4;

/**
 * Un examen blanc dans VS Code. C'est le vrai examshell de tdf qui tourne dans le terminal : il choisit
 * les exercices, corrige et note. Ici on suit son fichier exam/etat pour montrer le sujet, le chrono et le bon fichier.
 */
export class Examen implements vscode.Disposable {
  private readonly services: Services;
  private readonly montrer: (etat: EtatDeLExercice | undefined) => void;
  private readonly chrono = vscode.window.createStatusBarItem('tdf.chrono', vscode.StatusBarAlignment.Left, 11);
  private readonly ecoute: vscode.Disposable;
  private exercices: Exercices | undefined;
  private terminal: vscode.Terminal | undefined;
  private surveillance: { dispose(): void } | undefined;
  private battement: NodeJS.Timeout | undefined;
  private session: Session | undefined;
  /** Le terminal est sous le code, et non dans un onglet de l'éditeur. */
  private enBas = false;
  /** Nous avons caché les autres colonnes de l'éditeur : il faudra les rendre. */
  private agrandi = false;

  /** `montrer` affiche le sujet, ou ferme le panneau quand on lui donne undefined. */
  constructor(services: Services, montrer: (etat: EtatDeLExercice | undefined) => void) {
    this.services = services;
    this.montrer = montrer;
    this.chrono.name = 'Chrono de l\'examen tdf';
    this.chrono.command = 'tdf.exam';
    this.chrono.tooltip = 'Examen blanc en cours. Clic : revoir le sujet';
    this.ecoute = vscode.window.onDidCloseTerminal((terminal) => {
      if (terminal === this.terminal) {
        this.arreter();
      }
    });
  }

  get ouvert(): boolean {
    return this.terminal !== undefined;
  }

  /** Vrai quand un exercice attend l'étudiant. */
  get enCours(): boolean {
    return this.session !== undefined;
  }

  async demarrer(testeur: Testeur, exercices: Exercices): Promise<void> {
    await exercices.compilerExamshell();
    // Un double clic pendant la compilation ne doit pas ouvrir deux examens.
    if (this.terminal) {
      this.terminal.show();
      this.afficher();
      return;
    }
    this.exercices = exercices;
    this.enBas = false;
    this.terminal = vscode.window.createTerminal({
      name: 'Examshell',
      cwd: testeur.racine,
      shellPath: 'bash',
      shellArgs: [join(testeur.racine, 'run.sh'), 'exam'],
      // Les réglages de l'examshell ont besoin de place. Le terminal descend quand l'examen commence.
      location: vscode.TerminalLocation.Editor,
      iconPath: new vscode.ThemeIcon('mortar-board', new vscode.ThemeColor('tdf.accent')),
      isTransient: true,
    });
    this.terminal.show();
    await this.agrandir();
    this.surveillance = surveiller([exercices.fichierEtat], () => void this.suivre(), 500);
    // Une session gardée : tdf propose de la reprendre, son sujet est déjà utile.
    void this.suivre();
  }

  /** Tape une commande de l'examshell à la place de l'étudiant. tdf demande toujours de confirmer. */
  async taper(commande: 'grademe' | 'status' | 'finish'): Promise<void> {
    const { terminal, exercices, session } = this;
    if (!terminal || !exercices || !session) {
      return;
    }
    if (commande !== 'status') {
      await enregistrerDans(vrai(exercices.dossierRendu));
    }
    // L'écran de fin de tdf a besoin de place, comme celui du début.
    const peutFinir = session.mode === 'examen'
      && (commande === 'finish' || (commande === 'grademe' && session.niveau === DERNIER_NIVEAU));
    await this.placer({ enBas: !peutFinir });
    // Une ligne vide d'abord : tdf attend peut-être « Entrée pour continuer ». Sinon elle ne fait rien.
    terminal.sendText('', true);
    terminal.sendText(commande, true);
  }

  dispose(): void {
    this.arreter();
    this.ecoute.dispose();
    this.chrono.dispose();
  }

  private async suivre(): Promise<void> {
    const { exercices, session: avant } = this;
    if (!exercices) {
      return;
    }
    const session = exercices.session();
    this.session = session;
    const sansAide = session?.mode === 'examen' && this.services.maison.conditionsReelles;
    await (sansAide ? couperLesAides : rendreLesAides)(this.services.memoire);
    if (session) {
      await this.placer({ enBas: true });
    }
    this.afficher();
    if (!session) {
      if (avant) {
        await fermerLesOnglets(vrai(exercices.dossierRendu));
        this.terminal?.show();
      }
      return;
    }
    if (avant?.exercice === session.exercice && avant.debut === session.debut) {
      return;
    }
    try {
      const fichiers = exercices.fichiersARendre(session.exercice);
      await fermerLesOnglets(exercices.dossierRendu, fichiers);
      await ouvrirLesFichiers(fichiers, { sansAide });
    } catch (erreur) {
      this.services.journal.warn(`Fichiers de l'examen : ${message(erreur)}`);
    }
  }

  private afficher(): void {
    const { session, exercices } = this;
    clearInterval(this.battement);
    if (!session || !exercices) {
      this.chrono.hide();
      this.montrer(undefined);
      return;
    }
    this.battement = setInterval(() => this.battre(session), 1000);
    this.battre(session);
    this.chrono.show();
    const sujet = lireSujet(exercices.sujet('exam', session.exercice, session.langue));
    const echecs = session.echecs > 0 ? ` · ${session.echecs} échec${session.echecs > 1 ? 's' : ''}` : '';
    const points = session.mode === 'examen' ? ' · 25 points' : '';
    this.montrer({ nom: session.exercice, contexte: `niveau ${session.niveau}${points}${echecs}`, sujet, examen: session });
  }

  private battre({ mode, debut, fin, points }: Session): void {
    const reste = fin && fin - Date.now();
    const note = mode === 'examen' ? ` · ${points}/100` : '';
    this.chrono.text = `$(mortar-board) ${duree(reste ?? Date.now() - debut)}${note}`;
    this.chrono.color = reste !== undefined && reste < URGENT ? new vscode.ThemeColor('editorWarning.foreground') : undefined;
  }

  /** En bas, le terminal laisse la place au code et au sujet. Dans un onglet, les grands écrans de tdf tiennent. */
  private async placer({ enBas }: { enBas: boolean }): Promise<void> {
    this.terminal?.show();
    if (enBas !== this.enBas) {
      this.enBas = enBas;
      await this.retrecir();
      // Ces commandes de VS Code déplacent le terminal actif : celui qu'on vient de montrer.
      await vscode.commands.executeCommand(`workbench.action.terminal.${enBas ? 'moveToTerminalPanel' : 'moveToEditor'}`);
      if (!enBas) {
        await this.agrandir();
      }
    }
  }

  /** Les grands écrans de tdf veulent 80 colonnes : l'onglet du terminal prend la place des autres colonnes. */
  private async agrandir(): Promise<void> {
    if (vscode.window.tabGroups.all.length > 1) {
      this.agrandi = true;
      await vscode.commands.executeCommand('workbench.action.toggleMaximizeEditorGroup');
    }
  }

  private async retrecir(): Promise<void> {
    if (this.agrandi) {
      this.agrandi = false;
      await vscode.commands.executeCommand('workbench.action.toggleMaximizeEditorGroup');
    }
  }

  private arreter(): void {
    // VS Code rend lui-même les colonnes quand celle du terminal se ferme avec lui.
    if (vscode.window.tabGroups.all.length > 1) {
      void this.retrecir();
    }
    this.agrandi = false;
    this.surveillance?.dispose();
    clearInterval(this.battement);
    this.chrono.hide();
    this.terminal = undefined;
    this.surveillance = undefined;
    void rendreLesAides(this.services.memoire);
    if (this.session) {
      this.session = undefined;
      this.montrer(undefined);
    }
  }
}

/** Les éditeurs connaissent le vrai chemin, même si le testeur est derrière un lien symbolique. */
function vrai(dossier: string): string {
  try {
    return realpathSync(dossier);
  } catch {
    return dossier;
  }
}
