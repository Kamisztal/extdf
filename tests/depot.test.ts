import assert from 'node:assert/strict';
import { utimesSync } from 'node:fs';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { Projet } from '../src/noyau/projet.ts';
import { dateDuTest, Depot, enChantier, modifiesDepuis } from '../src/tdf/depot.ts';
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

test('retester une fonction complète le dernier score sans perdre les autres', (t) => {
  const { depot } = monter(t);
  const seule = (etat: string) => `T\tatoi\tskip\t0\t0\tnon sélectionnée\nT\titoa\t${etat}\t1\t0\nEND\n`;
  depot.enregistrer(PROJET, { contenu: 'T\tatoi\tub\t1\t0\tdétail\nT\titoa\tko\t1\t0\nEND\n', date: new Date(1000) });
  depot.completer(PROJET, { contenu: seule('ok'), date: new Date(5000) });

  const score = depot.lire(PROJET)!;
  assert.deepEqual(score.bilan.tests.map(({ nom, etat }) => [nom, etat]), [['ft_atoi', 'echec'], ['ft_itoa', 'reussi']]);
  assert.deepEqual(score.evolution, { casses: [], repares: ['ft_itoa'] });
  assert.equal(dateDuTest(score, 'ft_itoa').getTime(), 5000);
  assert.equal(dateDuTest(score, 'ft_atoi').getTime(), 1000);

  // ft_itoa.c a été retesté après sa modification, pas ft_atoi.c ni libft.h.
  const fichiers = ['ft_atoi.c', 'ft_itoa.c', 'libft.h'].map((nom) => ({ chemin: `/p/libft/${nom}`, date: 3000 }));
  assert.deepEqual(modifiesDepuis(score, fichiers), ['/p/libft/ft_atoi.c', '/p/libft/libft.h']);
});

test('sans score précédent, les fonctions laissées de côté restent « non testées »', (t) => {
  const { depot } = monter(t);
  depot.completer(PROJET, { contenu: 'T\tatoi\tskip\t0\t0\tnon sélectionnée\nT\titoa\tok\t1\t0\nEND\n', date: new Date(5000) });
  assert.deepEqual(depot.lire(PROJET)!.bilan.tests.map(({ etat }) => etat), ['non teste', 'reussi']);
});

test('un vieux résultat de tdf n\'écrase pas une fonction retestée depuis', (t) => {
  const { maison, depot, tdfEcrit } = monter(t);
  depot.enregistrer(PROJET, { contenu: RATE, date: new Date(50_000) });
  depot.completer(PROJET, { contenu: REUSSI, date: new Date(200_000) });
  tdfEcrit(RATE, 100, 'libft\t/p/libft\t100\t0\n');
  assert.equal(depot.synchroniser(PROJET, maison), false);
  assert.equal(depot.lire(PROJET)!.bilan.ok, 1);
});

test('une fonction est en chantier jusqu\'à sa première réussite, jamais après', (t) => {
  const { depot } = monter(t);
  const chantier = (contenu: string, date: number) => {
    depot.enregistrer(PROJET, { contenu, date: new Date(date) });
    const score = depot.lire(PROJET)!;
    return enChantier(score, score.bilan.tests[0]!);
  };
  assert.equal(chantier(RATE, 1000), true);
  assert.equal(chantier(REUSSI, 2000), false);
  assert.equal(chantier(RATE, 3000), false);
  // La réussite est oubliée par le .avant.res après deux échecs : seule la ligne O s'en souvient.
  assert.equal(chantier(RATE.replace('ko', 'crash'), 4000), false);
  depot.completer(PROJET, { contenu: RATE, date: new Date(5000) });
  const score = depot.lire(PROJET)!;
  assert.equal(enChantier(score, score.bilan.tests[0]!), false);
});
