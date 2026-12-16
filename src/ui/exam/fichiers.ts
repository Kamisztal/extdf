import * as vscode from 'vscode';
import { estDans } from '../../noyau/projet.ts';
import { cheminReel } from '../chemins.ts';

/**
 * Un langage à part, coloré comme du C : ni l'extension C/C++, ni les suggestions, ni Copilot
 * ne s'en occupent (voir `[tdf-c-exam]` dans package.json). Aucun réglage de l'étudiant ne change,
 * donc rien n'est à remettre après l'examen, même si VS Code se ferme au milieu.
 */
const C_SANS_AIDE = 'tdf-c-exam';

/** Ouvre les fichiers à rendre dans la première colonne. Le premier reçoit le curseur. */
export async function ouvrirLesFichiers(chemins: string[], { sansAide = false } = {}): Promise<void> {
  for (const chemin of [...chemins].reverse()) {
    let document = await vscode.workspace.openTextDocument(vscode.Uri.file(chemin));
    if (sansAide) {
      document = await vscode.languages.setTextDocumentLanguage(document, C_SANS_AIDE);
    }
    const editeur = await vscode.window.showTextDocument(document, { viewColumn: vscode.ViewColumn.One, preview: false });
    // La norme veut des tabulations, et un fichier vide n'indique rien à VS Code.
    editeur.options = { insertSpaces: false, tabSize: 4 };
  }
}

export async function enregistrerDans(dossier: string): Promise<void> {
  await Promise.all(vscode.workspace.textDocuments
    .filter((document) => document.isDirty && estDans(cheminReel(document.uri) ?? '', dossier))
    .map((document) => document.save()));
}

/** Ferme les onglets de `dossier`, sauf ceux de `garder`. tdf a déjà rangé ces fichiers dans ses archives. Ce qui n'est pas enregistré reste ouvert. */
export async function fermerLesOnglets(dossier: string, garder: string[] = []): Promise<void> {
  const aFermer = vscode.window.tabGroups.all.flatMap(({ tabs }) => tabs).filter(({ input, isDirty }) => {
    const chemin = input instanceof vscode.TabInputText && input.uri.scheme === 'file' ? input.uri.fsPath : undefined;
    return !isDirty && chemin !== undefined && estDans(chemin, dossier) && !garder.includes(chemin);
  });
  await vscode.window.tabGroups.close(aFermer, true);
}
