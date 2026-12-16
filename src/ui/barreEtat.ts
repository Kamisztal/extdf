import * as vscode from 'vscode';
import { presenter, type Couleur, type Etat } from './presentation.ts';

const COULEURS: Record<Couleur, string | undefined> = {
  reussi: 'tdf.reussi',
  echec: 'tdf.echec',
  accent: 'tdf.accent',
  aucune: undefined,
};

/** Les commandes que l'infobulle a le droit de lancer. */
const COMMANDES = ['tdf.ouvrirTesteur', 'tdf.basculerWatch', 'tdf.reglages'];

/** Une seule case dans la barre d'état : le score. Le reste est dans son infobulle. */
export class BarreEtat implements vscode.Disposable {
  private readonly score = vscode.window.createStatusBarItem('tdf.score', vscode.StatusBarAlignment.Left, 10);

  constructor() {
    this.score.name = 'Score tdf';
  }

  afficher(etat: Etat | undefined, daltonien: boolean): void {
    if (!etat) {
      this.score.hide();
      return;
    }
    const { texte, couleur, infobulle, commande } = presenter(etat);
    const palette = daltonien && (couleur === 'reussi' || couleur === 'echec') ? 'Daltonien' : '';
    const id = COULEURS[couleur];
    const bulle = new vscode.MarkdownString(infobulle, true);
    bulle.isTrusted = { enabledCommands: COMMANDES };

    this.score.text = texte;
    this.score.color = id && new vscode.ThemeColor(`${id}${palette}`);
    this.score.tooltip = bulle;
    this.score.command = commande;
    this.score.show();
  }

  dispose(): void {
    this.score.dispose();
  }
}
