import assert from 'node:assert/strict';
import { utimesSync } from 'node:fs';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { Projet } from '../src/noyau/projet.ts';
import { Depot } from '../src/tdf/depot.ts';
import { Maison } from '../src/tdf/maison.ts';
import { dossierTemporaire, ecrire } from './outils.ts';

const PROJET: Projet = { module: 'libft', chemin: '/p/libft' };
const RATE = 'T\tatoi\tko\t1\t0\nEND\n';
const REUSSI = 'T\tatoi\tok\t1\t0\nEND\n';

function monter(t: TestContext) {
  const racine = dossierTemporaire(t);
  const dossierMaison = join(racine, 'maison');
  /** Simule un test fini dans l'interface de tdf à la seconde `quand`. */
  const tdfEcrit = (contenu: string, quand: number, preuves: string, module = 'libft') => {
    const res = `derniere/${module}.res`;
    ecrire(dossierMaison, { [res]: contenu, 'preuves.txt': preuves });
    utimesSync(join(dossierMaison, res), quand, quand);
  };
  return { maison: new Maison(dossierMaison), depot: new Depot(join(racine, 'depot')), dossierMaison, tdfEcrit };
}

test('reprend un résultat de tdf une seule fois', (t) => {
  const { maison, depot, tdfEcrit } = monter(t);
  assert.equal(depot.synchroniser(PROJET, maison), false);
  tdfEcrit(RATE, 100.5, 'libft\t/p/libft\t100\t0\n');
  assert.equal(depot.synchroniser(PROJET, maison), true);
  assert.equal(depot.synchroniser(PROJET, maison), false);
  assert.equal(depot.lire(PROJET)?.bilan.ok, 0);
});

test('ignore le résultat d\'une autre Libft, d\'une correction ou d\'un test en cours', (t) => {
  const { maison, depot, tdfEcrit } = monter(t);
  tdfEcrit(RATE, 100, 'libft\t/p/libft\t50\t0\nlibft\t/autre/libft\t100\t0\n');
  assert.equal(depot.synchroniser(PROJET, maison), false);
  // Le mode correction n'écrit pas de preuve : la nôtre est plus vieille que le .res.
  tdfEcrit(RATE, 100, 'libft\t/p/libft\t50\t0\n');
  assert.equal(depot.synchroniser(PROJET, maison), false);
  tdfEcrit('T\tatoi\tok\t1\t0\n', 100, 'libft\t/p/libft\t100\t0\n');
  assert.equal(depot.synchroniser(PROJET, maison), false);
});

test('gnl : la ligne F suffit à reconnaître le projet', (t) => {
  const { maison, depot, tdfEcrit } = monter(t);
  tdfEcrit('S\tRendu\nL\tOK\tx\t\nF\t1\t0\t0\t1 42\t/p/gnl\n', 100, '', 'gnl');
  assert.equal(depot.synchroniser({ module: 'gnl', chemin: '/p/gnl' }, maison), true);
  assert.equal(depot.synchroniser({ module: 'gnl', chemin: '/p/autre' }, maison), false);
});

test('compare avec la tentative précédente', (t) => {
  const { depot } = monter(t);
  depot.enregistrer(PROJET, { contenu: RATE, date: new Date(1000) });
  assert.equal(depot.lire(PROJET)?.evolution, undefined);
  depot.enregistrer(PROJET, { contenu: REUSSI, date: new Date(2000) });
  depot.enregistrer(PROJET, { contenu: REUSSI, date: new Date(3000) });
  const score = depot.lire(PROJET);
  assert.deepEqual(score?.evolution, { casses: [], repares: ['ft_atoi'] });
  assert.equal(score?.date.getTime(), 3000);
});

test('reprend libft.avant.res quand un seul projet a été testé', (t) => {
  const { maison, depot, tdfEcrit, dossierMaison } = monter(t);
  ecrire(dossierMaison, { 'derniere/libft.avant.res': RATE });
  tdfEcrit(REUSSI, 100, 'libft\t/p/libft\t100\t0\n');
  depot.synchroniser(PROJET, maison);
  assert.deepEqual(depot.lire(PROJET)?.evolution?.repares, ['ft_atoi']);
});
