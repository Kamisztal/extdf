import { realpathSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as vscode from 'vscode';
import { estDans } from '../noyau/projet.ts';

/**
 * Les projets sont connus par leur vrai chemin, comme dans tdf. Si le dossier a été ouvert par
 * un lien symbolique, on rend l'adresse que VS Code connaît : sinon il ouvrirait le fichier en double.
 */
export function adresse(chemin: string): vscode.Uri {
  for (const { uri } of vscode.workspace.workspaceFolders ?? []) {
    if (uri.scheme === 'file') {
      const reel = cheminReel(uri);
      if (reel && estDans(chemin, reel)) {
        return vscode.Uri.file(join(uri.fsPath, relative(reel, chemin)));
      }
    }
  }
  return vscode.Uri.file(chemin);
}

/** Vrai chemin d'un fichier ouvert, ou undefined s'il n'est pas sur le disque. */
export function cheminReel(uri: vscode.Uri): string | undefined {
  try {
    return uri.scheme === 'file' ? realpathSync(uri.fsPath) : undefined;
  } catch {
    return undefined;
  }
}
