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

  private readonly watch = vscode.window.createStatusBarItem('tdf.watch', vscode.StatusBarAlignment.Left, 8);

  constructor() {
    this.watch.name = 'Mode watch de tdf';
    this.watch.command = 'tdf.basculerWatch';
    this.score.name = 'Score tdf';
    this.bouton.name = 'Ouvrir le testeur des fous';
    this.bouton.text = '$(terminal)';
    this.bouton.tooltip = 'Ouvrir le testeur des fous';
    this.bouton.accessibilityInformation = { label: 'Ouvrir le testeur des fous', role: 'button' };
    this.bouton.command = 'tdf.ouvrirTesteur';
  }

  /** `watch` : undefined quand le mode watch n'existe pas pour ce projet. */
  afficher(etat: Etat | undefined, daltonien: boolean, watch?: boolean): void {
    if (etat?.testeurInstalle && watch !== undefined) {
      this.watch.text = watch ? '$(eye)' : '$(eye-closed)';
      const texte = watch
        ? 'Mode watch : la fonction que tu enregistres est retestée toute seule. Clic : désactiver'
        : 'Mode watch désactivé. Clic : retester chaque fonction quand tu l\'enregistres';
      this.watch.tooltip = texte;
      this.watch.accessibilityInformation = { label: texte, role: 'button' };
      this.watch.show();
    } else {
      this.watch.hide();
    }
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
    this.watch.dispose();
  }
}
