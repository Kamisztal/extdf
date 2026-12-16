import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as vscode from 'vscode';
import { DOSSIER_EXTENSION } from '../tdf/installation.ts';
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

/**
 * Une copie de ce qu'il y avait avant, lue par ressources/desinstaller.js : après la désinstallation,
 * l'extension ne tourne plus et VS Code n'a plus sa mémoire.
 */
function noter(reglage: string, valeur: string, avant: string | undefined, reglages: string): void {
  const fichier = join(DOSSIER_EXTENSION, 'apparence.json');
  let note: Record<string, unknown> = {};
  try {
    note = JSON.parse(readFileSync(fichier, 'utf8')) as Record<string, unknown>;
  } catch {
    // Première fois.
  }
  note[reglage] = { fichier: reglages, valeur, avant };
  mkdirSync(DOSSIER_EXTENSION, { recursive: true });
  writeFileSync(fichier, JSON.stringify(note, null, 2));
}

/** Le settings.json de l'étudiant : deux dossiers au-dessus du stockage de l'extension. */
function fichierDesReglages(contexte: vscode.ExtensionContext): string {
  return join(dirname(dirname(contexte.globalStorageUri.fsPath)), 'settings.json');
}

async function basculer(reglage: string, valeur: string, contexte: vscode.ExtensionContext): Promise<void> {
  const memoire = contexte.globalState;
  const cle = `avant.${reglage}`;
  if (vaut(reglage, valeur)) {
    // Rien de noté : undefined efface le réglage, et VS Code reprend son thème de base.
    await changer('workbench', reglage, memoire.get<string>(cle));
    await memoire.update(cle, undefined);
  } else {
    const { globalValue, workspaceValue } = vscode.workspace.getConfiguration('workbench').inspect<string>(reglage) ?? {};
    await memoire.update(cle, workspaceValue ?? globalValue);
    // À distance (SSH, WSL), ces réglages sont sur l'autre ordinateur : le script de désinstallation ne les verrait pas.
    if (!vscode.env.remoteName) {
      noter(reglage, valeur, globalValue, fichierDesReglages(contexte));
    }
    await changer('workbench', reglage, valeur);
  }
}

export function basculerTheme(contexte: vscode.ExtensionContext): Promise<void> {
  return basculer(reglageDuTheme(), THEME, contexte);
}

export function basculerIcones(contexte: vscode.ExtensionContext): Promise<void> {
  return basculer('iconTheme', ICONES, contexte);
}
