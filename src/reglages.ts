import * as vscode from 'vscode';

/** Tout ce que l'étudiant peut couper. Les valeurs par défaut sont dans package.json. */
export type Interrupteur =
  | 'watch' | 'boutons' | 'survol' | 'alertes'
  | 'norminette' | 'relecture' | 'fichiersEnTrop'
  | 'header42' | 'miseAJourAuto';

export function estActif(nom: Interrupteur): boolean {
  return vscode.workspace.getConfiguration('tdf').get(nom, true);
}

export function texteDe(nom: 'login' | 'email' | 'dossierTesteur'): string {
  return vscode.workspace.getConfiguration('tdf').get(nom, '').trim();
}

/** Écrit là où le réglage compte : dans le projet s'il y est déjà changé, sinon pour toutes les fenêtres. */
export async function changer(section: string, nom: string, valeur: unknown): Promise<void> {
  const reglages = vscode.workspace.getConfiguration(section);
  const duProjet = reglages.inspect(nom)?.workspaceValue !== undefined;
  await reglages.update(nom, valeur, duProjet ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global);
}
