import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { ecrireHeader, lireDate, trouverAuteur, type Header } from '../src/noyau/header42.ts';
import { Installation, TRAVAIL, tropAncien } from '../src/tdf/installation.ts';
import { dossierTemporaire, ecrire } from './outils.ts';

/** L'extension se fait oublier : hors 42, chez les autres, et après son départ. */

const RACINE = join(import.meta.dirname, '..');
const paquet = JSON.parse(readFileSync(join(RACINE, 'package.json'), 'utf8')) as {
  contributes: {
    commands: { command: string }[];
    menus: { commandPalette: { command: string; when: string }[] };
    views: { tdf: { id: string; when?: string }[] };
    keybindings: { command: string; when: string }[];
  };
};

test('sans projet de 42 : ni icône du fou, ni raccourci', () => {
  const { views, keybindings, menus } = paquet.contributes;
  // VS Code cache l'icône d'un panneau dont toutes les vues sont cachées.
  assert.deepEqual(views.tdf.map(({ when }) => when), views.tdf.map(() => 'tdf.projet'));
  assert.ok(keybindings.every(({ when }) => when.startsWith('tdf.projet &&')));
  assert.equal(menus.commandPalette.find(({ command }) => command === 'tdf.lancerTests')?.when, 'tdf.projet');
});

test('chaque commande annoncée existe, et inversement', () => {
  const code = readFileSync(join(RACINE, 'src', 'extension.ts'), 'utf8');
  const ecrites = [...code.matchAll(/^ {4}'(tdf\.\w+)':/gm)].map(([, nom]) => nom!);
  const annoncees = paquet.contributes.commands.map(({ command }) => command);
  assert.deepEqual(ecrites.filter((nom) => !['tdf.lancerFonction', 'tdf.voirEchec'].includes(nom)).sort(), annoncees.sort());
});

const header = (login: string, modifiePar = login): Header => ({
  fichier: 'x.c', login, mail: `${login}@student.42.fr`, cree: '2026/12/15 09:00:00', creePar: login, modifie: '2026/12/15 09:00:00', modifiePar,
});
const moi = { login: 'patrick', mail: 'patrick@student.42.fr' };

test('header : jamais le login du binôme, jamais dans le projet d\'un autre', () => {
  assert.deepEqual(trouverAuteur(undefined, [header('alice'), header('alice')]).identite, { login: 'alice', mail: 'alice@student.42.fr' });
  assert.deepEqual(trouverAuteur(undefined, [header('alice'), header('patrick')]), { chezUnAutre: false, doute: ['alice', 'patrick'] });
  assert.equal(trouverAuteur(moi, [header('alice'), header('patrick')]).chezUnAutre, false);
  assert.equal(trouverAuteur(moi, [header('alice', 'patrick')]).chezUnAutre, false);
  assert.equal(trouverAuteur(moi, [header('alice')]).chezUnAutre, true);
  assert.equal(trouverAuteur(moi, []).chezUnAutre, false);
  assert.equal(trouverAuteur(undefined, []).identite, undefined);
});

test('header : la date se relit et « Updated by » garde son auteur', () => {
  assert.equal(lireDate('2026/12/15 09:04:07').getTime(), new Date(2026, 11, 15, 9, 4, 7).getTime());
  assert.match(ecrireHeader(header('alice', 'patrick')), /Updated: \S+ \S+ by patrick /);
});

test('trouve un tdf cloné à côté du projet, après la commande et son propre clone', (t) => {
  const racine = dossierTemporaire(t);
  const tdf = (version: string) => ({ 'run.sh': '', 'moteur/version.h': `# define TDF_VERSION "${version}"\n` });
  const installation = new Installation(join(racine, 'ext/testeur_des_fous'), join(racine, 'bin/tdf'));
  ecrire(join(racine, 'cursus/testeur_des_fous'), tdf('3.8.2'));
  const projet = join(racine, 'cursus/libft');
  // Pas lancé tant que l'étudiant n'a pas dit oui.
  assert.equal(installation.trouver('', projet), undefined);
  const voisin = installation.trouver('', projet, [installation.voisin(projet)!])!;
  assert.deepEqual(voisin, { racine: join(racine, 'cursus/testeur_des_fous'), gere: false });
  assert.equal(tropAncien(voisin), true);
  ecrire(join(racine, 'ext/testeur_des_fous'), tdf('3.10.0'));
  const clone = installation.trouver('', join(racine, 'cursus/libft'))!;
  assert.equal(clone.gere, true);
  assert.equal(tropAncien(clone), false);
});

const { desinstaller, TRAVAIL: gardes } = createRequire(import.meta.url)('../ressources/desinstaller.js') as { desinstaller: (maison: string) => void; TRAVAIL: string[] };

test('désinstaller : rend la place et le thème, garde le code de l\'étudiant', (t) => {
  const racine = dossierTemporaire(t);
  const reglages = join(racine, 'Code/User/settings.json');
  ecrire(racine, {
    '.tdf-vscode/norminette/bin/norminette': '', '.tdf-vscode/resultats/a/libft.res': '',
    '.tdf-vscode/testeur_des_fous/run.sh': '', '.tdf-vscode/testeur_des_fous/banque_travail/exam/inter/inter.c': 'int x;',
    '.tdf-vscode/apparence.json': JSON.stringify({
      colorTheme: { fichier: reglages, valeur: 'tdf-nuit-des-fous', avant: 'Monokai' },
      iconTheme: { fichier: reglages, valeur: 'tdf-icones' },
    }),
    'Code/User/settings.json': '{\n  // à moi\n  "workbench.colorTheme": "tdf-nuit-des-fous",\n  "workbench.iconTheme": "tdf-icones",\n  "editor.tabSize": 4\n}\n',
    '.testeur_des_fous/save.txt': 'à ne pas toucher',
  });
  desinstaller(racine);
  assert.equal(readFileSync(reglages, 'utf8'), '{\n  // à moi\n  "workbench.colorTheme": "Monokai",\n  "editor.tabSize": 4\n}\n');
  assert.deepEqual(readdirSync(join(racine, '.tdf-vscode')), ['testeur_des_fous']);
  assert.deepEqual(readdirSync(join(racine, '.tdf-vscode/testeur_des_fous')), ['banque_travail']);
  assert.equal(existsSync(join(racine, '.testeur_des_fous/save.txt')), true);
});

test('désinstaller : pas de virgule en trop, même dans un profil de VS Code', (t) => {
  const racine = dossierTemporaire(t);
  const note = JSON.stringify({
    colorTheme: { fichier: join(racine, 'User/settings.json'), valeur: 'tdf-nuit-des-fous' },
    iconTheme: { fichier: join(racine, 'User/settings.json'), valeur: 'tdf-icones' },
  });
  const theme = '"workbench.colorTheme": "tdf-nuit-des-fous"';
  const icones = '"workbench.iconTheme": "tdf-icones"';
  const cas: [string, object][] = [
    [`{\n  "a": 1,\n  ${theme},\n  ${icones}\n}\n`, { a: 1 }],
    [`{\n  ${theme},\n  "a": 1,\n  ${icones}\n}\n`, { a: 1 }],
    [`{\n  ${icones},\n  ${theme}\n}\n`, {}],
    [`{ ${theme} }`, {}],
  ];
  for (const [texte, attendu] of cas) {
    for (const reglages of ['User/settings.json', 'User/profiles/ab12/settings.json']) {
      ecrire(racine, { '.tdf-vscode/apparence.json': note, [reglages]: texte });
      desinstaller(racine);
      assert.deepEqual(JSON.parse(readFileSync(join(racine, reglages), 'utf8')), attendu);
    }
  }
});

test('l\'installation et la désinstallation gardent les mêmes dossiers', () => {
  assert.deepEqual(gardes, TRAVAIL);
});

test('désinstaller : le tdf du terminal reste en place, et tout part s\'il n\'y a rien à garder', (t) => {
  const garde = dossierTemporaire(t);
  ecrire(garde, {
    '.tdf-vscode/testeur_des_fous/run.sh': '',
    '.local/bin/tdf': `#!/usr/bin/env bash\n# racine=${join(garde, '.tdf-vscode/testeur_des_fous')}\n`,
  });
  desinstaller(garde);
  assert.equal(existsSync(join(garde, '.tdf-vscode/testeur_des_fous/run.sh')), true);
  const vide = dossierTemporaire(t);
  ecrire(vide, { '.tdf-vscode/testeur_des_fous/run.sh': '' });
  desinstaller(vide);
  desinstaller(vide);
  assert.equal(existsSync(join(vide, '.tdf-vscode')), false);
});
