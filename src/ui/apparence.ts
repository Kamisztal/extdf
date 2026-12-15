import * as vscode from 'vscode';

/**
 * Le thème et les icônes de tdf sont en option : seule une commande de l'étudiant les active.
 * On note ce qu'il avait avant, pour le lui rendre quand il les désactive.
 */

/** VS Code range un thème par son `id`, ou par son `label` s'il n'en a pas (voir package.json). */
const THEME = 'tdf-nuit-des-fous';
const ICONES = 'tdf-icones';

/** Quand VS Code suit le mode clair ou sombre de l'ordinateur, le thème se règle ailleurs. */
function reglageDuTheme(): string {
  if (!vscode.workspace.getConfiguration('window').get('autoDetectColorScheme', false)) {
    return 'colorTheme';
  }
  const { Light, HighContrastLight } = vscode.ColorThemeKind;
  return [Light, HighContrastLight].includes(vscode.window.activeColorTheme.kind) ? 'preferredLightColorTheme' : 'preferredDarkColorTheme';
}

async function basculer(reglage: string, valeur: string, memoire: vscode.Memento): Promise<void> {
  const reglages = vscode.workspace.getConfiguration('workbench');
  const { globalValue, workspaceValue } = reglages.inspect<string>(reglage) ?? {};
  // Un réglage du projet passe devant celui de l'utilisateur : c'est lui qu'il faut changer.
  const duProjet = workspaceValue !== undefined;
  const cible = duProjet ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global;
  const cle = `avant.${reglage}`;

  if (reglages.get(reglage) === valeur) {
    // Rien de noté : undefined efface le réglage, et VS Code reprend son thème de base.
    await reglages.update(reglage, memoire.get<string>(cle), cible);
    await memoire.update(cle, undefined);
  } else {
    await memoire.update(cle, duProjet ? workspaceValue : globalValue);
    await reglages.update(reglage, valeur, cible);
  }
}

export function basculerTheme(memoire: vscode.Memento): Promise<void> {
  return basculer(reglageDuTheme(), THEME, memoire);
}

export function basculerIcones(memoire: vscode.Memento): Promise<void> {
  return basculer('iconTheme', ICONES, memoire);
}
