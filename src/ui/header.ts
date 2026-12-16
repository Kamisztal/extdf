import { execFile } from 'node:child_process';
import { userInfo } from 'node:os';
import { basename } from 'node:path';
import { promisify } from 'node:util';
import * as vscode from 'vscode';
import { changer, estActif, texteDe } from '../reglages.ts';
import {
  actualiserHeader, lireDate, lireHeader, LIGNES_DU_HEADER, nouveauHeader, porteUnHeader, trouverAuteur,
  type Auteur, type Header, type Identite,
} from '../noyau/header42.ts';
import { extensionQuiFaitDeja } from './voisines.ts';

/** Avec la sauvegarde automatique de VS Code, la date du header ne change pas plus souvent. */
const PAUSE_AUTOMATIQUE = 10 * 60 * 1000;
const PLACE_DU_HEADER = new vscode.Range(0, 0, LIGNES_DU_HEADER, 0);

function mailDe(login: string): string {
  return `${login}@student.42.fr`;
}

/** Le mail de 42 que l'étudiant a déjà donné à git, s'il y en a un. */
async function mailDeGit(): Promise<string | undefined> {
  try {
    const { stdout } = await promisify(execFile)('git', ['config', '--global', 'user.email']);
    return /@student\.42\S*/.test(stdout) ? stdout.trim() : undefined;
  } catch {
    return undefined;
  }
}

/** Insère le header de 42 dans les nouveaux fichiers et le met à jour à chaque enregistrement. */
export class Header42 implements vscode.Disposable {
  private readonly abonnements: vscode.Disposable;
  /** Où est ce fichier : dans le projet ouvert, dans un projet où tdf est coupé, ou ailleurs. */
  private readonly situer: (uri: vscode.Uri) => 'projet' | 'coupé' | 'ailleurs';
  /** Les headers déjà écrits dans le projet ouvert. */
  private readonly headersDuProjet: () => readonly Header[];
  private questionPosee = false;

  constructor(situer: Header42['situer'], headersDuProjet: () => readonly Header[]) {
    this.situer = situer;
    this.headersDuProjet = headersDuProjet;
    this.abonnements = vscode.Disposable.from(
      vscode.workspace.onWillSaveTextDocument((enregistrement) => {
        const { document, reason } = enregistrement;
        if (this.actif && document.isDirty && porteUnHeader(basename(document.fileName))) {
          enregistrement.waitUntil(Promise.resolve(this.surEnregistrement(document, reason)));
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
    const { identite, doute } = this.auteur();
    const choisie = identite ?? (doute.length > 0 ? await this.choisir(doute) : await this.demander());
    if (choisie) {
      await this.ecrire(editeur.document, choisie);
    }
  }

  /** Ce que le header utilise quand l'étudiant n'a rien réglé. */
  identiteTrouvee(): Identite | undefined {
    return trouverAuteur(this.session(), this.headersDuProjet()).identite;
  }

  dispose(): void {
    this.abonnements.dispose();
  }

  private get actif(): boolean {
    return estActif('header42') && !extensionQuiFaitDeja('header');
  }

  private surEnregistrement(document: vscode.TextDocument, raison: vscode.TextDocumentSaveReason): vscode.TextEdit[] {
    const header = lireHeader(this.enTete(document));
    if (!header) {
      return [];
    }
    if (raison === vscode.TextDocumentSaveReason.AfterDelay && Date.now() - lireDate(header.modifie).getTime() < PAUSE_AUTOMATIQUE) {
      return [];
    }
    const lieu = this.situer(document.uri);
    if (lieu === 'coupé') {
      return [];
    }
    if (lieu === 'ailleurs') {
      // minishell, la piscine... : seulement les fichiers qui portent déjà ton login.
      const moi = this.moi();
      return moi?.login === header.login ? this.misesAJour(document, moi) : [];
    }
    const { identite, chezUnAutre, doute } = this.auteur();
    if (doute.length > 0 && !this.questionPosee) {
      this.questionPosee = true;
      void this.choisir(doute);
    }
    return identite && !chezUnAutre ? this.misesAJour(document, identite) : [];
  }

  private misesAJour(document: vscode.TextDocument, { login }: Identite): vscode.TextEdit[] {
    const neuf = actualiserHeader(this.enTete(document), basename(document.fileName), login, new Date());
    // Ligne par ligne : le curseur et l'historique d'annulation ne bougent pas ailleurs.
    return (neuf?.split('\n') ?? []).flatMap((ligne, numero) => {
      const actuelle = document.lineAt(numero);
      return actuelle.text === ligne ? [] : [vscode.TextEdit.replace(actuelle.range, ligne)];
    });
  }

  private enTete(document: vscode.TextDocument): string {
    return document.getText(PLACE_DU_HEADER).replaceAll('\r\n', '\n');
  }

  /** Un nouveau fichier vide du projet reçoit son header tout de suite. */
  private async preparer(uri: vscode.Uri): Promise<void> {
    if (!this.actif || !porteUnHeader(basename(uri.fsPath)) || this.situer(uri) !== 'projet') {
      return;
    }
    const { identite, chezUnAutre } = this.auteur();
    if (!identite || chezUnAutre) {
      return;
    }
    const document = await vscode.workspace.openTextDocument(uri);
    if (document.getText() === '') {
      await this.ecrire(document, identite);
    }
  }

  private async ecrire(document: vscode.TextDocument, identite: Identite): Promise<void> {
    const changements = new vscode.WorkspaceEdit();
    if (lireHeader(this.enTete(document))) {
      changements.set(document.uri, this.misesAJour(document, identite));
    } else {
      const suite = document.getText() === '' || document.lineAt(0).text !== '' ? '\n\n' : '\n';
      changements.insert(document.uri, new vscode.Position(0, 0), nouveauHeader(basename(document.fileName), identite, new Date()) + suite);
    }
    await vscode.workspace.applyEdit(changements);
  }

  private auteur(): Auteur {
    return trouverAuteur(this.moi(), this.headersDuProjet());
  }

  /** Le login réglé, sinon celui de la session à l'école. */
  private moi(): Identite | undefined {
    const login = texteDe('login');
    return login ? { login, mail: texteDe('email') || mailDe(login) } : this.session();
  }

  private session(): Identite | undefined {
    const { USER, MAIL } = process.env;
    return USER && MAIL?.includes('@') ? { login: USER, mail: MAIL } : undefined;
  }

  /** Projet à plusieurs : un clic sur son login, et la question ne revient plus. */
  private async choisir(logins: string[]): Promise<Identite | undefined> {
    const login = await vscode.window.showInformationMessage(
      'Vous êtes plusieurs dans ce projet. Quel est ton login, pour le header 42 ?', ...logins.slice(0, 4),
    );
    const mail = this.headersDuProjet().find((header) => header.login === login)?.mail;
    return login && mail ? this.retenir({ login, mail }) : undefined;
  }

  private async demander(): Promise<Identite | undefined> {
    const mailConnu = await mailDeGit();
    const login = (await vscode.window.showInputBox({
      prompt: 'Ton login 42, pour le header',
      // Sur les postes de l'école, sous Linux, le nom de la session est le login.
      value: mailConnu?.split('@')[0] ?? (process.platform === 'linux' ? userInfo().username : ''),
      ignoreFocusOut: true,
    }))?.trim();
    const mail = login && (await vscode.window.showInputBox({
      prompt: 'Ton mail 42', value: mailConnu?.startsWith(`${login}@`) ? mailConnu : mailDe(login), ignoreFocusOut: true,
    }))?.trim();
    return login && mail ? this.retenir({ login, mail }) : undefined;
  }

  private async retenir(identite: Identite): Promise<Identite> {
    await changer('tdf', 'login', identite.login);
    await changer('tdf', 'email', identite.mail);
    return identite;
  }
}
