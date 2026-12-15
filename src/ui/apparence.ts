import * as vscode from 'vscode';
import { changer } from '../reglages.ts';

/**
 * Le thème et les icônes de tdf sont en option : seul l'étudiant les active.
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

function vaut(reglage: string, valeur: string): boolean {
  return vscode.workspace.getConfiguration('workbench').get(reglage) === valeur;
}

export function themeActif(): boolean {
  return vaut(reglageDuTheme(), THEME);
}

export function iconesActives(): boolean {
  return vaut('iconTheme', ICONES);
}

async function basculer(reglage: string, valeur: string, memoire: vscode.Memento): Promise<void> {
  const cle = `avant.${reglage}`;
  if (vaut(reglage, valeur)) {
    // Rien de noté : undefined efface le réglage, et VS Code reprend son thème de base.
    await changer('workbench', reglage, memoire.get<string>(cle));
    await memoire.update(cle, undefined);
  } else {
    const { globalValue, workspaceValue } = vscode.workspace.getConfiguration('workbench').inspect<string>(reglage) ?? {};
    await memoire.update(cle, workspaceValue ?? globalValue);
    await changer('workbench', reglage, valeur);
  }
}

export function basculerTheme(memoire: vscode.Memento): Promise<void> {
  return basculer(reglageDuTheme(), THEME, memoire);
}

export function basculerIcones(memoire: vscode.Memento): Promise<void> {
  return basculer('iconTheme', ICONES, memoire);
}
