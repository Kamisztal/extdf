import { join } from 'node:path';
import * as vscode from 'vscode';
import type { Projet } from '../noyau/projet.ts';
import type { Testeur } from '../tdf/installation.ts';

/** Ouvre le vrai menu de tdf dans un onglet de l'éditeur : il a besoin de place. */
export class TerminalTesteur implements vscode.Disposable {
  private terminal: vscode.Terminal | undefined;
  private cwd: string | undefined;

  ouvrir(testeur: Testeur, projet: Projet | undefined): void {
    const cwd = projet?.chemin ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (!this.terminal || this.terminal.exitStatus || this.cwd !== cwd) {
      this.cwd = cwd;
      this.terminal = vscode.window.createTerminal({
        name: 'Le testeur des fous',
        // tdf propose dans son menu le projet du dossier où il est lancé.
        cwd,
        shellPath: 'bash',
        shellArgs: [join(testeur.racine, 'run.sh')],
        location: vscode.TerminalLocation.Editor,
        iconPath: new vscode.ThemeIcon('terminal', new vscode.ThemeColor('tdf.accent')),
        isTransient: true,
      });
    }
    this.terminal.show();
  }

  get ouvert(): boolean {
    return this.terminal !== undefined && this.terminal.exitStatus === undefined;
  }

  dispose(): void {
    this.terminal?.dispose();
  }
}
