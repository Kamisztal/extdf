import * as vscode from 'vscode';
import { join } from 'node:path';
import { Controleur } from './controleur.ts';
import { Depot } from './tdf/depot.ts';
import { DOSSIER_EXTENSION, Installation } from './tdf/installation.ts';
import { Maison } from './tdf/maison.ts';

export function activate(contexte: vscode.ExtensionContext): void {
  const journal = vscode.window.createOutputChannel('Le testeur des fous', { log: true });
  contexte.subscriptions.push(journal);

  if (process.platform === 'win32') {
    journal.warn('tdf a besoin de bash, cc et make : ouvre ton projet dans WSL.');
    return;
  }

  const controleur = new Controleur({
    journal,
    memoire: contexte.globalState,
    installation: new Installation(),
    maison: new Maison(),
    depot: new Depot(join(DOSSIER_EXTENSION, 'resultats')),
  });
  contexte.subscriptions.push(
    controleur,
    vscode.commands.registerCommand('tdf.lancerTests', () => controleur.lancerTests()),
    vscode.commands.registerCommand('tdf.arreterTests', () => controleur.arreterTests()),
    vscode.commands.registerCommand('tdf.ouvrirTesteur', () => controleur.ouvrirTesteur()),
    vscode.commands.registerCommand('tdf.installer', () => controleur.installer()),
    vscode.commands.registerCommand('tdf.mettreAJour', () => controleur.mettreAJour()),
    vscode.commands.registerCommand('tdf.voirJournal', () => journal.show()),
  );
  controleur.demarrer();
}
