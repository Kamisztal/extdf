import * as vscode from 'vscode';
import { changer, estActif, texteDe } from '../../reglages.ts';
import { basculerIcones, basculerTheme, iconesActives, themeActif } from '../apparence.ts';
import { GROUPES, lireDemande, type Demande, type EtatDesReglages, type IdOption } from './options.ts';
import { ecrirePage } from './page.ts';

/** Ce que la page affiche sans pouvoir le changer. */
export type Constats = Pick<EtatDesReglages, 'trouves' | 'infos'>;

/** La page de réglages. Les réglages de VS Code restent la seule vérité : la page les lit et les écrit. */
export class PageDeReglages implements vscode.Disposable {
  private readonly extension: vscode.Uri;
  private readonly memoire: vscode.Memento;
  private readonly constats: () => Constats;
  private panneau: vscode.WebviewPanel | undefined;

  constructor(extension: vscode.Uri, memoire: vscode.Memento, constats: () => Constats) {
    this.extension = extension;
    this.memoire = memoire;
    this.constats = constats;
  }

  ouvrir(): void {
    if (this.panneau) {
      this.panneau.reveal();
      return;
    }
    const dossiers = ['media', 'themes'].map((nom) => vscode.Uri.joinPath(this.extension, nom));
    const panneau = vscode.window.createWebviewPanel('tdf.reglages', 'Réglages de tdf', vscode.ViewColumn.Active, {
      enableScripts: true,
      localResourceRoots: dossiers,
    });
    this.panneau = panneau;
    panneau.iconPath = vscode.Uri.joinPath(this.extension, 'media', 'icone.png');
    const abonnements = vscode.Disposable.from(
      panneau.webview.onDidReceiveMessage((recu) => {
        const demande = lireDemande(recu);
        if (demande) {
          void this.repondre(demande);
        }
      }),
      vscode.workspace.onDidChangeConfiguration(() => this.actualiser()),
      vscode.window.onDidChangeActiveColorTheme(() => this.actualiser()),
    );
    panneau.onDidDispose(() => {
      abonnements.dispose();
      this.panneau = undefined;
    });
    panneau.webview.html = this.page(panneau.webview);
  }

  /** À appeler quand tdf, la norminette ou le projet ont changé. */
  actualiser(): void {
    if (this.panneau) {
      void this.panneau.webview.postMessage(this.etat());
    }
  }

  dispose(): void {
    this.panneau?.dispose();
  }

  private async repondre(demande: Demande): Promise<void> {
    switch (demande.type) {
      case 'basculer':
        await this.basculer(demande.id);
        break;
      case 'ecrire':
        await changer('tdf', demande.id, demande.valeur || undefined);
        break;
      case 'lancer':
        await vscode.commands.executeCommand(demande.commande);
        break;
      case 'pret':
        break;
    }
    this.actualiser();
  }

  private basculer(id: IdOption): Promise<void> {
    switch (id) {
      case 'theme':
        return basculerTheme(this.memoire);
      case 'icones':
        return basculerIcones(this.memoire);
      default:
        return changer('tdf', id, !estActif(id));
    }
  }

  private etat(): EtatDesReglages {
    const actif = (id: IdOption) => (id === 'theme' ? themeActif() : id === 'icones' ? iconesActives() : estActif(id));
    const options = GROUPES.flatMap((groupe) => groupe.options).map(({ id }) => [id, actif(id)]);
    return {
      options: Object.fromEntries(options) as EtatDesReglages['options'],
      champs: { login: texteDe('login'), email: texteDe('email') },
      ...this.constats(),
    };
  }

  private page(webview: vscode.Webview): string {
    const adresse = (...morceaux: string[]) => webview.asWebviewUri(vscode.Uri.joinPath(this.extension, ...morceaux)).toString();
    return ecrirePage({
      source: webview.cspSource,
      style: adresse('media', 'reglages', 'page.css'),
      script: adresse('media', 'reglages', 'page.js'),
      titre: adresse('media', 'reglages', 'titre.svg'),
      fou: adresse('media', 'icone.png'),
      icones: ['c', 'h', 'makefile', 'archive'].map((nom) => adresse('themes', 'icones', `${nom}.svg`)),
    });
  }
}
