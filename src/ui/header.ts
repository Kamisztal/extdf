import { basename } from 'node:path';
import * as vscode from 'vscode';
import { changer, estActif, texteDe } from '../reglages.ts';
import { actualiserHeader, lireHeader, LIGNES_DU_HEADER, nouveauHeader, porteUnHeader, type Identite } from '../noyau/header42.ts';

/** Une autre extension qui fait déjà ce travail : on la laisse faire. */
const AUTRE_EXTENSION = 'kube.42header';

function mailDe(login: string): string {
  return `${login}@student.42.fr`;
}

const PLACE_DU_HEADER = new vscode.Range(0, 0, LIGNES_DU_HEADER, 0);

/** Insère le header de 42 dans les nouveaux fichiers et le met à jour à chaque enregistrement. */
export class Header42 implements vscode.Disposable {
  private readonly abonnements: vscode.Disposable;
  /** Vrai si ce fichier fait partie du projet ouvert. */
  private readonly estDuProjet: (uri: vscode.Uri) => boolean;
  /** Login et mail trouvés dans les fichiers du projet. */
  private readonly identiteDuProjet: () => Identite | undefined;

  constructor(estDuProjet: (uri: vscode.Uri) => boolean, identiteDuProjet: () => Identite | undefined) {
    this.estDuProjet = estDuProjet;
    this.identiteDuProjet = identiteDuProjet;
    this.abonnements = vscode.Disposable.from(
      vscode.workspace.onWillSaveTextDocument((enregistrement) => {
        if (this.actif && enregistrement.document.isDirty) {
          enregistrement.waitUntil(Promise.resolve(this.misesAJour(enregistrement.document)));
        }
      }),
      vscode.workspace.onDidCreateFiles(({ files }) => files.forEach((uri) => void this.preparer(uri))),
    );
  }

  /** Commande : met le header à jour, ou l'insère s'il n'y en a pas. */
  async inserer(): Promise<void> {
    const editeur = vscode.window.activeTextEditor;
    if (!editeur || !porteUnHeader(basename(editeur.document.fileName))) {
      void vscode.window.showInformationMessage('Le header de 42 va dans un fichier .c, .h ou un Makefile.');
      return;
    }
    const identite = this.identite() ?? (await this.demander());
    if (identite) {
      await this.ecrire(editeur.document, identite);
    }
  }

  dispose(): void {
    this.abonnements.dispose();
  }

  private get actif(): boolean {
    return estActif('header42') && !vscode.extensions.getExtension(AUTRE_EXTENSION);
  }

  private misesAJour(document: vscode.TextDocument): vscode.TextEdit[] {
    const nom = basename(document.fileName);
    const texte = document.getText(PLACE_DU_HEADER).replaceAll('\r\n', '\n');
    const auteur = this.identite()?.login ?? lireHeader(texte)?.login;
    const neuf = auteur && porteUnHeader(nom) ? actualiserHeader(texte, nom, auteur, new Date()) : undefined;
    // Ligne par ligne : le curseur et l'historique d'annulation ne bougent pas ailleurs.
    return (neuf?.split('\n') ?? []).flatMap((ligne, numero) => {
      const actuelle = document.lineAt(numero);
      return actuelle.text === ligne ? [] : [vscode.TextEdit.replace(actuelle.range, ligne)];
    });
  }

  /** Un nouveau fichier vide du projet reçoit son header tout de suite. */
  private async preparer(uri: vscode.Uri): Promise<void> {
    const identite = this.identite();
    if (!this.actif || !identite || !porteUnHeader(basename(uri.fsPath)) || !this.estDuProjet(uri)) {
      return;
    }
    const document = await vscode.workspace.openTextDocument(uri);
    if (document.getText() === '') {
      await this.ecrire(document, identite);
    }
  }

  private async ecrire(document: vscode.TextDocument, identite: Identite): Promise<void> {
    const changements = new vscode.WorkspaceEdit();
    const existant = this.misesAJour(document);
    if (existant.length > 0) {
      changements.set(document.uri, existant);
    } else {
      const suite = document.getText() === '' || document.lineAt(0).text !== '' ? '\n\n' : '\n';
      changements.insert(document.uri, new vscode.Position(0, 0), nouveauHeader(basename(document.fileName), identite, new Date()) + suite);
    }
    await vscode.workspace.applyEdit(changements);
  }

  /** Dans l'ordre : les réglages, les headers déjà écrits dans le projet, puis la session de l'école. */
  private identite(): Identite | undefined {
    const login = texteDe('login');
    if (login) {
      return { login, mail: texteDe('email') || mailDe(login) };
    }
    return this.identiteTrouvee();
  }

  /** Ce que le header utilise quand l'étudiant n'a rien réglé. */
  identiteTrouvee(): Identite | undefined {
    const { USER, MAIL } = process.env;
    return this.identiteDuProjet() ?? (USER && MAIL ? { login: USER, mail: MAIL } : undefined);
  }

  private async demander(): Promise<Identite | undefined> {
    const login = (await vscode.window.showInputBox({ prompt: 'Ton login 42, pour le header', ignoreFocusOut: true }))?.trim();
    const mail = login && (await vscode.window.showInputBox({
      prompt: 'Ton mail 42', value: mailDe(login), ignoreFocusOut: true,
    }))?.trim();
    if (!login || !mail) {
      return undefined;
    }
    await changer('tdf', 'login', login);
    await changer('tdf', 'email', mail);
    return { login, mail };
  }
}
