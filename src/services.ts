import * as vscode from 'vscode';
import type { Depot } from './tdf/depot.ts';
import type { Installation } from './tdf/installation.ts';
import type { Maison } from './tdf/maison.ts';
import type { Norminette } from './tdf/norminette.ts';
import type { Traceur } from './tdf/traceur.ts';

export interface Services {
  contexte: vscode.ExtensionContext;
  /** Dossier de l'extension, pour ses images et ses pages. */
  extension: vscode.Uri;
  journal: vscode.LogOutputChannel;
  memoire: vscode.Memento;
  installation: Installation;
  norminette: Norminette;
  maison: Maison;
  depot: Depot;
  traceur: Traceur;
}

export function message(erreur: unknown): string {
  return erreur instanceof Error ? erreur.message : String(erreur);
}

/** Écrit l'erreur dans le journal et la montre, avec un bouton pour lire le détail. */
export function signaler(journal: vscode.LogOutputChannel, titre: string, erreur: unknown): void {
  journal.error(`${titre} : ${message(erreur)}`);
  const voir = 'Voir le journal';
  void vscode.window.showErrorMessage(`${titre} : ${message(erreur)}`, voir).then((choix) => {
    if (choix === voir) {
      journal.show();
    }
  });
}
