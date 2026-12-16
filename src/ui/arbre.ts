import * as vscode from 'vscode';
import type { Definition } from '../noyau/code.ts';
import { adresse } from './chemins.ts';

export interface Noeud {
  titre: string;
  detail?: string;
  infobulle?: string;
  icone: string;
  couleur?: string;
  lieu?: Definition;
  /** Sans lieu : la commande lancée d'un clic. */
  commande?: string;
  enfants?: Noeud[];
  ouvert?: boolean;
}

/** Une liste à plusieurs niveaux dans le panneau du fou. Elle se refait en entier à chaque changement. */
export class Arbre implements vscode.TreeDataProvider<Noeud>, vscode.Disposable {
  private readonly changement = new vscode.EventEmitter<void>();
  private readonly vue: vscode.TreeView<Noeud>;
  private racines: Noeud[] = [];
  private chemins = new Map<Noeud, string>();

  readonly onDidChangeTreeData = this.changement.event;

  constructor(id: string) {
    this.vue = vscode.window.createTreeView(id, { treeDataProvider: this, showCollapseAll: false });
  }

  afficher(racines: Noeud[], { message, pastille }: { message?: string; pastille?: vscode.ViewBadge } = {}): void {
    this.racines = racines;
    this.chemins = new Map();
    this.numeroter(racines, '');
    this.vue.message = message;
    this.vue.badge = pastille;
    this.changement.fire();
  }

  getChildren(noeud?: Noeud): Noeud[] {
    return noeud ? noeud.enfants ?? [] : this.racines;
  }

  getTreeItem(noeud: Noeud): vscode.TreeItem {
    const { Collapsed, Expanded, None } = vscode.TreeItemCollapsibleState;
    const item = new vscode.TreeItem(noeud.titre, noeud.enfants?.length ? (noeud.ouvert ? Expanded : Collapsed) : None);
    item.id = this.chemins.get(noeud);
    item.description = noeud.detail;
    item.tooltip = noeud.infobulle ?? [noeud.titre, noeud.detail].filter(Boolean).join('\n');
    item.iconPath = new vscode.ThemeIcon(noeud.icone, noeud.couleur ? new vscode.ThemeColor(noeud.couleur) : undefined);
    if (noeud.lieu) {
      const { chemin, ligne } = noeud.lieu;
      item.command = {
        title: 'Ouvrir',
        command: 'vscode.open',
        arguments: [adresse(chemin), { selection: new vscode.Range(ligne, 0, ligne, 0) } satisfies vscode.TextDocumentShowOptions],
      };
    } else if (noeud.commande) {
      item.command = { title: noeud.titre, command: noeud.commande };
    }
    return item;
  }

  dispose(): void {
    this.vue.dispose();
    this.changement.dispose();
  }

  /** VS Code garde une ligne ouverte ou fermée tant que son identifiant ne change pas. */
  private numeroter(noeuds: Noeud[], prefixe: string): void {
    const vus = new Map<string, number>();
    for (const noeud of noeuds) {
      const rang = vus.get(noeud.titre) ?? 0;
      vus.set(noeud.titre, rang + 1);
      const chemin = `${prefixe}/${noeud.titre}${rang ? `#${rang}` : ''}`;
      this.chemins.set(noeud, chemin);
      this.numeroter(noeud.enfants ?? [], chemin);
    }
  }
}
