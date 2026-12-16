import * as vscode from 'vscode';
import { premierProjet } from '../noyau/projet.ts';

const CLE = 'wslExplique';
const AIDE = 'https://code.visualstudio.com/docs/remote/wsl';

async function expliquer(): Promise<void> {
  const ouvrir = 'Comment faire';
  const choix = await vscode.window.showInformationMessage(
    'tdf ne tourne pas directement sous Windows : il a besoin de bash, cc et make. Ouvre ton projet dans WSL et l\'extension marchera.', ouvrir,
  );
  if (choix === ouvrir) {
    await vscode.env.openExternal(vscode.Uri.parse(AIDE));
  }
}

/** Sous Windows sans WSL : chaque commande explique quoi faire, et un projet de 42 ouvert le dit une fois. */
export function expliquerWsl(contexte: vscode.ExtensionContext): void {
  const { contributes } = contexte.extension.packageJSON as { contributes: { commands: { command: string }[] } };
  contexte.subscriptions.push(...contributes.commands.map(({ command }) => vscode.commands.registerCommand(command, expliquer)));

  const unProjet = (vscode.workspace.workspaceFolders ?? []).some(({ uri }) => uri.scheme === 'file' && premierProjet(uri.fsPath));
  if (unProjet && !contexte.globalState.get(CLE)) {
    void contexte.globalState.update(CLE, true);
    void expliquer();
  }
}
