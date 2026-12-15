import * as vscode from 'vscode';
import { join } from 'node:path';
import { Controleur } from './controleur.ts';
import { Depot } from './tdf/depot.ts';
import { DOSSIER_EXTENSION, Installation } from './tdf/installation.ts';
import { Maison } from './tdf/maison.ts';
import { Norminette } from './tdf/norminette.ts';
import { Traceur } from './tdf/traceur.ts';
import { basculerIcones, basculerTheme } from './ui/apparence.ts';

export function activate(contexte: vscode.ExtensionContext): void {
  const journal = vscode.window.createOutputChannel('Le testeur des fous', { log: true });
  contexte.subscriptions.push(journal);

  if (process.platform === 'win32') {
    journal.warn('tdf a besoin de bash, cc et make : ouvre ton projet dans WSL.');
    return;
  }

  const controleur = new Controleur({
    extension: contexte.extensionUri,
    journal,
    memoire: contexte.globalState,
    installation: new Installation(),
    norminette: new Norminette(),
    maison: new Maison(),
    depot: new Depot(join(DOSSIER_EXTENSION, 'resultats')),
    traceur: new Traceur(contexte.asAbsolutePath(join('ressources', 'traceur.c'))),
  });
  contexte.subscriptions.push(
    controleur,
    vscode.commands.registerCommand('tdf.lancerTests', () => controleur.lancer()),
    vscode.commands.registerCommand('tdf.relancerEchecs', () => controleur.relancerLesEchecs()),
    // Les deux suivantes ne servent qu'aux boutons dans le code : elles ont besoin d'un nom de fonction.
    vscode.commands.registerCommand('tdf.lancerFonction', (nom: string) => controleur.lancer({ fonctions: [nom] })),
    vscode.commands.registerCommand('tdf.voirEchec', (nom: string) => controleur.voirEchec(nom)),
    vscode.commands.registerCommand('tdf.arreterTests', () => controleur.arreterTests()),
    vscode.commands.registerCommand('tdf.ouvrirTesteur', () => controleur.ouvrirTesteur()),
    vscode.commands.registerCommand('tdf.installer', () => controleur.installer()),
    vscode.commands.registerCommand('tdf.mettreAJour', () => controleur.mettreAJour()),
    vscode.commands.registerCommand('tdf.installerNorminette', () => controleur.installerNorminette()),
    vscode.commands.registerCommand('tdf.basculerWatch', () => controleur.basculerWatch()),
    vscode.commands.registerCommand('tdf.header42', () => controleur.insererHeader()),
    vscode.commands.registerCommand('tdf.reglages', () => controleur.ouvrirReglages()),
    vscode.commands.registerCommand('tdf.basculerTheme', () => basculerTheme(contexte.globalState)),
    vscode.commands.registerCommand('tdf.basculerIcones', () => basculerIcones(contexte.globalState)),
    vscode.commands.registerCommand('tdf.voirJournal', () => journal.show()),
  );
  controleur.demarrer();
}
