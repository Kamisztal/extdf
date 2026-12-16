import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

const RACINE = join(import.meta.dirname, '..');

function json<T>(...chemin: string[]): T {
  return JSON.parse(readFileSync(join(RACINE, ...chemin), 'utf8')) as T;
}

interface Paquet {
  activationEvents: string[];
  contributes: {
    themes: { id: string; path: string }[];
    iconThemes: { id: string; path: string }[];
    configurationDefaults: Record<string, unknown>;
  };
}

interface Associations {
  file: string;
  folder: string;
  folderExpanded: string;
  fileExtensions: Record<string, string>;
  fileNames: Record<string, string>;
  languageIds: Record<string, string>;
}

const { activationEvents, contributes } = json<Paquet>('package.json');

test('le thème et les icônes ne s\'activent pas tout seuls', () => {
  // configurationDefaults est le moyen, pour une extension, d'imposer un réglage à l'installation :
  // seul notre propre langage d'examen a le droit d'y être.
  assert.deepEqual(Object.keys(contributes.configurationDefaults), ['[tdf-c-exam]']);
  // Sans activation par langage, le magasin de VS Code ouvre son choix de thèmes après l'installation.
  assert.ok(activationEvents.some((evenement) => evenement.startsWith('onLanguage')));
  const source = readFileSync(join(RACINE, 'src', 'ui', 'apparence.ts'), 'utf8');
  for (const { id } of [...contributes.themes, ...contributes.iconThemes]) {
    assert.ok(source.includes(`'${id}'`), `${id} n'a pas de commande pour le désactiver`);
  }
});

test('le thème ne contient que des couleurs valides', () => {
  const { path } = contributes.themes[0]!;
  const { colors, tokenColors } = json<{ colors: Record<string, string>; tokenColors: { settings: { foreground: string } }[] }>(path);
  for (const couleur of [...Object.values(colors), ...tokenColors.map(({ settings }) => settings.foreground)]) {
    assert.match(couleur, /^#[0-9a-f]{6}([0-9a-f]{2})?$/);
  }
});

test('chaque icône citée existe', () => {
  const { path } = contributes.iconThemes[0]!;
  const theme = json<Associations & { iconDefinitions: Record<string, { iconPath: string }>; light: Associations }>(path);
  for (const { iconPath } of Object.values(theme.iconDefinitions)) {
    assert.ok(existsSync(join(RACINE, dirname(path), iconPath)), iconPath);
  }
  for (const { file, folder, folderExpanded, fileExtensions, fileNames, languageIds } of [theme, theme.light]) {
    const citees = [file, folder, folderExpanded, ...[fileExtensions, fileNames, languageIds].flatMap((liste) => Object.values(liste))];
    assert.deepEqual(citees.filter((nom) => !(nom in theme.iconDefinitions)), []);
  }
});
