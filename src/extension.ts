import * as vscode from 'vscode';
import { join } from 'node:path';
import { Controleur } from './controleur.ts';
import type { Services } from './services.ts';
import { Depot } from './tdf/depot.ts';
import { DOSSIER_EXTENSION, Installation } from './tdf/installation.ts';
import { Maison } from './tdf/maison.ts';
import { Norminette } from './tdf/norminette.ts';
import { Traceur } from './tdf/traceur.ts';
import { basculerIcones, basculerTheme } from './ui/apparence.ts';
import { expliquerWsl } from './ui/windows.ts';

export function activate(contexte: vscode.ExtensionContext): void {
  if (process.platform === 'win32') {
    expliquerWsl(contexte);
    return;
  }
  // Créé au premier message : sans projet de 42, VS Code n'affiche pas ce journal dans sa liste.
  let journal: vscode.LogOutputChannel | undefined;
  const services: Services = {
    contexte,
    extension: contexte.extensionUri,
    get journal() {
      return (journal ??= vscode.window.createOutputChannel('Le testeur des fous', { log: true }));
    },
    memoire: contexte.globalState,
    installation: new Installation(),
    norminette: new Norminette(),
    maison: new Maison(),
    depot: new Depot(join(DOSSIER_EXTENSION, 'resultats')),
    traceur: new Traceur(contexte.asAbsolutePath(join('ressources', 'traceur.c'))),
  };
  const controleur = new Controleur(services);
  const commandes: Record<string, (nom: string) => unknown> = {
    'tdf.lancerTests': () => controleur.lancer(),
    'tdf.relancerEchecs': () => controleur.relancerLesEchecs(),
    'tdf.arreterTests': () => controleur.arreterTests(),
    // Les deux suivantes ne servent qu'aux boutons dans le code : elles ont besoin d'un nom de fonction.
    'tdf.lancerFonction': (nom) => controleur.lancer({ fonctions: [nom] }),
    'tdf.voirEchec': (nom) => controleur.voirEchec(nom),
    'tdf.ouvrirTesteur': () => controleur.ouvrirTesteur(),
    'tdf.exam': () => controleur.passerUnExamen(),
    'tdf.entrainement': () => controleur.sEntrainer(),
    'tdf.piles': () => controleur.voirLesPiles(),
    'tdf.installer': () => controleur.installer(),
    'tdf.mettreAJour': () => controleur.mettreAJour(),
    'tdf.installerNorminette': () => controleur.installerNorminette(),
    'tdf.basculerWatch': () => controleur.basculerWatch(),
    'tdf.basculerProjet': () => controleur.basculerProjet(),
    'tdf.header42': () => controleur.insererHeader(),
    'tdf.reglages': () => controleur.ouvrirReglages(),
    'tdf.basculerTheme': () => basculerTheme(contexte),
    'tdf.basculerIcones': () => basculerIcones(contexte),
    'tdf.voirJournal': () => services.journal.show(),
  };
  contexte.subscriptions.push(
    controleur,
    { dispose: () => journal?.dispose() },
    ...Object.entries(commandes).map(([nom, lancer]) => vscode.commands.registerCommand(nom, lancer)),
  );
  controleur.demarrer();
}
