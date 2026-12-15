import * as vscode from 'vscode';
import { presenter, type Couleur, type Etat } from './presentation.ts';

const COULEURS: Record<Couleur, string | undefined> = {
  reussi: 'tdf.reussi',
  echec: 'tdf.echec',
  accent: 'tdf.accent',
  aucune: undefined,
};

export class BarreEtat implements vscode.Disposable {
  private readonly score = vscode.window.createStatusBarItem('tdf.score', vscode.StatusBarAlignment.Left, 10);
  private readonly bouton = vscode.window.createStatusBarItem('tdf.ouvrir', vscode.StatusBarAlignment.Left, 9);

  constructor() {
    this.score.name = 'Score tdf';
    this.bouton.name = 'Ouvrir le testeur des fous';
    this.bouton.text = '$(terminal)';
    this.bouton.tooltip = 'Ouvrir le testeur des fous';
    this.bouton.accessibilityInformation = { label: 'Ouvrir le testeur des fous', role: 'button' };
    this.bouton.command = 'tdf.ouvrirTesteur';
  }

  afficher(etat: Etat | undefined, daltonien: boolean): void {
    if (!etat) {
      this.score.hide();
      this.bouton.hide();
      return;
    }
    const { texte, couleur, infobulle, commande } = presenter(etat);
    const palette = daltonien && (couleur === 'reussi' || couleur === 'echec') ? 'Daltonien' : '';
    const id = COULEURS[couleur];

    this.score.text = texte;
    this.score.color = id && new vscode.ThemeColor(`${id}${palette}`);
    this.score.tooltip = new vscode.MarkdownString(infobulle);
    this.score.command = commande;
    this.score.show();
    if (etat.testeurInstalle) {
      this.bouton.show();
    } else {
      this.bouton.hide();
    }
  }

  dispose(): void {
    this.score.dispose();
    this.bouton.dispose();
  }
}
