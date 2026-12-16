import * as vscode from 'vscode';
import { ecrireDocument, type Habits } from './document.ts';

export interface Modele {
  id: string;
  titre: string;
  /** Sous-dossier de media/ qui contient page.css et page.js. */
  dossier: string;
  corps: string;
  /** Laisse le curseur dans le code. */
  discret?: boolean;
  colonne?: vscode.ViewColumn;
}

export function habiller(webview: vscode.Webview, extension: vscode.Uri, dossier: string): Habits {
  const adresse = (...morceaux: string[]) => webview.asWebviewUri(vscode.Uri.joinPath(extension, 'media', ...morceaux)).toString();
  return {
    source: webview.cspSource,
    styles: [adresse('commun.css'), adresse(dossier, 'page.css')],
    scripts: [adresse('ciel.js'), adresse(dossier, 'page.js')],
  };
}

/** Une page de l'extension à côté du code. Une seule à la fois : la rouvrir la ramène devant. */
export class Fenetre<Etat> implements vscode.Disposable {
  private readonly extension: vscode.Uri;
  private readonly modele: Modele;
  private readonly surMessage: (recu: unknown) => void;
  private readonly surFermeture: () => void;
  private panneau: vscode.WebviewPanel | undefined;
  private etat: Etat | undefined;

  constructor(extension: vscode.Uri, modele: Modele, surMessage: (recu: unknown) => void, surFermeture: () => void = () => {}) {
    this.extension = extension;
    this.modele = modele;
    this.surMessage = surMessage;
    this.surFermeture = surFermeture;
  }

  get ouverte(): boolean {
    return this.panneau !== undefined;
  }

  ouvrir(titre = this.modele.titre): void {
    const { id, dossier, corps, discret = false, colonne = vscode.ViewColumn.Active } = this.modele;
    if (this.panneau) {
      this.panneau.title = titre;
      this.panneau.reveal(undefined, discret);
      return;
    }
    const panneau = vscode.window.createWebviewPanel(id, titre, { viewColumn: colonne, preserveFocus: discret }, {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extension, 'media')],
    });
    this.panneau = panneau;
    panneau.iconPath = vscode.Uri.joinPath(this.extension, 'media', 'icone.png');
    const ecoute = panneau.webview.onDidReceiveMessage((recu: unknown) => {
      // La page se recharge à chaque fois qu'elle redevient visible : elle redemande alors son contenu.
      if ((recu as { type?: unknown } | null)?.type === 'pret') {
        this.envoyer();
      } else {
        this.surMessage(recu);
      }
    });
    panneau.onDidDispose(() => {
      ecoute.dispose();
      this.panneau = undefined;
      this.surFermeture();
    });
    panneau.webview.html = ecrireDocument(titre, habiller(panneau.webview, this.extension, dossier), corps);
  }

  afficher(etat: Etat): void {
    this.etat = etat;
    this.envoyer();
  }

  dispose(): void {
    this.panneau?.dispose();
  }

  private envoyer(): void {
    if (this.etat !== undefined) {
      void this.panneau?.webview.postMessage(this.etat);
    }
  }
}
