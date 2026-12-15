import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { Module } from '../src/noyau/projet.ts';
import { Installation, version } from '../src/tdf/installation.ts';
import { lancerTests, TestsArretes } from '../src/tdf/lanceur.ts';
import { Maison } from '../src/tdf/maison.ts';
import { surveiller } from '../src/tdf/surveillance.ts';
import { dossierTemporaire, ecrire } from './outils.ts';

const VERSION_H = '# define TDF_VERSION "9.9.9"\n';

/** Faux testeur : un run.sh minuscule qui se comporte comme celui de tdf. */
function monter(t: TestContext, module: Module, script: string, fonctions?: string[]) {
  const racine = dossierTemporaire(t);
  ecrire(racine, { 'tdf/run.sh': script, 'tdf/moteur/version.h': VERSION_H, 'projet/x.c': '' });
  const arret = new AbortController();
  let sortie = '';
  const maison = new Maison(join(racine, 'maison'));
  const tests = () => lancerTests({
    testeur: { racine: join(racine, 'tdf'), gere: false },
    projet: { module, chemin: join(racine, 'projet') },
    maison,
    fonctions,
    signal: arret.signal,
    surSortie: (texte) => { sortie += texte; },
  });
  return { racine, arret, tests, sortie: () => sortie };
}

test('libft : récupère « results » dans le dossier de build et nettoie', async (t) => {
  const { tests, sortie, racine } = monter(t, 'libft', [
    'echo "$TMPDIR" ; echo "$@"', 'd="$(mktemp -d "$TMPDIR/testeur_des_fous.XXXXXX")"', 'printf "T\\tatoi\\tko\\t1\\t0\\nEND\\n" > "$d/results"', 'exit 1',
  ].join('\n'));
  assert.match(await tests(), /^T\tatoi\tko/);
  const [temporaire, args] = sortie().split('\n');
  assert.equal(args, `libft --projet ${join(racine, 'projet')} -k --audit`);
  assert.equal(existsSync(temporaire!), false);
});

test('libft : quelques fonctions seulement', async (t) => {
  const { tests, sortie } = monter(t, 'libft', 'echo "$@" ; exit 2', ['ft_atoi', 'ft_lstadd_back']);
  await assert.rejects(tests());
  assert.match(sortie(), /^libft atoi lstadd_back --projet /);
});

test('une erreur de tdf n\'est jamais prise pour un score', async (t) => {
  await assert.rejects(monter(t, 'libft', 'echo non ; exit 2').tests(), /code 2/);
  await assert.rejects(monter(t, 'printf', 'printf "S\\tOK\\tx\\t\\n" > "$5" ; exit 1').tests(), /avant la fin/);
});

test('arrêter tue aussi les programmes lancés par tdf', async (t) => {
  const { tests, arret, sortie } = monter(t, 'libft', 'sleep 60 & echo $! ; wait');
  const fin = tests();
  while (!sortie()) {
    await new Promise((suite) => setTimeout(suite, 20));
  }
  arret.abort();
  await assert.rejects(fin, TestsArretes);
  assert.throws(() => process.kill(Number(sortie().trim()), 0), { code: 'ESRCH' });
});

test('installe, retrouve et met à jour son clone', async (t) => {
  const racine = dossierTemporaire(t);
  const origine = join(racine, 'origine');
  const git = (...args: string[]) => execFileSync('git', ['-C', origine, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { stdio: 'ignore' });
  ecrire(origine, { 'run.sh': '', 'moteur/version.h': VERSION_H });
  git('init');
  git('add', '.');
  git('commit', '-m', 'un');

  const installation = new Installation(join(racine, 'ext/testeur_des_fous'), join(racine, 'bin/tdf'), `file://${origine}`);
  assert.equal(installation.trouver(), undefined);
  await installation.installer();
  const testeur = installation.trouver();
  assert.equal(testeur?.gere, true);
  assert.deepEqual(readdirSync(join(racine, 'ext')), ['testeur_des_fous']);

  ecrire(origine, { 'moteur/version.h': VERSION_H.replace('9.9.9', '10.0.0') });
  git('commit', '-am', 'deux');
  await installation.mettreAJour(testeur);
  assert.equal(version(testeur), '10.0.0');

  // Un testeur installé par l'étudiant passe avant, et n'est jamais modifié.
  ecrire(racine, { 'bin/tdf': `#!/usr/bin/env bash\n# racine=${origine}\n` });
  const perso = installation.trouver();
  assert.deepEqual(perso, { racine: origine, gere: false });
  await assert.rejects(installation.mettreAJour(perso), /cloné à la main/);
  assert.equal(installation.trouver('/nulle/part'), undefined);
});

test('un clone raté ne laisse rien derrière lui', async (t) => {
  const racine = dossierTemporaire(t);
  const installation = new Installation(join(racine, 'ext/testeur_des_fous'), join(racine, 'bin/tdf'), `file://${racine}/absent`);
  await assert.rejects(installation.installer());
  assert.deepEqual(readdirSync(join(racine, 'ext')), []);
});

test('surveiller voit un fichier qui n\'existait pas', async (t) => {
  const racine = dossierTemporaire(t);
  const cible = join(racine, 'libft.res');
  const vu = new Promise<void>((suite) => {
    const garde = surveiller([cible], suite, 20);
    t.after(() => garde.dispose());
  });
  const attente = setInterval(() => undefined, 1000);
  t.after(() => clearInterval(attente));
  await new Promise((suite) => setTimeout(suite, 60));
  ecrire(racine, { brouillon: 'x' });
  renameSync(join(racine, 'brouillon'), cible);
  await vu;
});
