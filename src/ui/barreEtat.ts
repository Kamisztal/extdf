import * as vscode from 'vscode';
import { presenter, type Couleur, type Etat } from './presentation.ts';

const COULEURS: Record<Couleur, string | undefined> = {
  reussi: 'tdf.reussi',
  echec: 'tdf.echec',
  accent: 'tdf.accent',
  aucune: undefined,
};

/** Les commandes que l'infobulle a le droit de lancer. */
const COMMANDES = ['tdf.basculerWatch', 'tdf.reglages'];

/** Deux cases dans la barre d'état : le score, et le menu de tdf. Le reste est dans l'infobulle du score. */
export class BarreEtat implements vscode.Disposable {
  private readonly score = vscode.window.createStatusBarItem('tdf.score', vscode.StatusBarAlignment.Left, 10);

  private readonly menu = vscode.window.createStatusBarItem('tdf.menu', vscode.StatusBarAlignment.Left, 9);

  constructor() {
    this.score.name = 'Score tdf';
    this.menu.name = 'Menu de tdf';
    this.menu.text = '$(terminal) tdf';
    this.menu.tooltip = 'Ouvrir le menu du testeur des fous';
    this.menu.command = 'tdf.ouvrirTesteur';
  }

  afficher(etat: Etat | undefined, daltonien: boolean): void {
    if (!etat) {
      this.score.hide();
      this.menu.hide();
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
    // Sans testeur, la première case propose déjà de l'installer.
    if (etat.testeurInstalle) {
      this.menu.show();
    } else {
      this.menu.hide();
    }
  }

  dispose(): void {
    this.score.dispose();
    this.menu.dispose();
  }
}
