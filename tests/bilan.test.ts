import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cheminTeste, comparer, lireBilan } from '../src/noyau/bilan.ts';
import { fixture } from './outils.ts';

test('libft : compte les fonctions et garde les détails', () => {
  const bilan = lireBilan('libft', fixture('libft.res'));
  assert.equal(`${bilan.ok}/${bilan.total}`, '40/43');
  assert.equal(bilan.termine, true);
  assert.equal(bilan.incomplet, false);
  assert.deepEqual(bilan.echecs.map(({ nom, type }) => [nom, type]), [['ft_atoi', 'UB'], ['ft_calloc', 'FAUX'], ['ft_split', 'COMPIL']]);
  assert.match(bilan.echecs[0]!.details[0]!, /^ft_atoi\.c:34:18: runtime error/);
});

test('libft : reconnaît un échec qui vient des tests de tdf', () => {
  const { echecs } = lireBilan('libft', fixture('libft.res'));
  assert.deepEqual(echecs.filter((echec) => echec.fauteDuTesteur).map((echec) => echec.nom), ['ft_split']);
});

test('libft : warn compte comme réussi, skip comme absent, les contrôles ko vont dans le rendu', () => {
  const bilan = lireBilan('libft', [
    'P\tsplit\tmissing\tabsent de libft.h', 'P\titoa\twarn\tnoms différents',
    'T\titoa\twarn\t5\t0\tremarque', 'T\tsplit\tskip\t0\t0', 'A\tko\tMakefile à la racine\t', 'END', '',
  ].join('\n'));
  assert.equal(bilan.ok, 1);
  assert.equal(bilan.total, 2);
  assert.deepEqual(bilan.absents, ['ft_split']);
  assert.deepEqual(bilan.rendu, ['prototype de ft_split : absent de libft.h', 'Makefile à la racine']);
});

test('un fichier en cours d\'écriture n\'est pas terminé, sa dernière ligne coupée est ignorée', () => {
  const bilan = lireBilan('libft', 'T\tatoi\tok\t1\t0\nT\tsplit\tk');
  assert.equal(bilan.total, 1);
  assert.equal(bilan.termine, false);
  assert.equal(lireBilan('gnl', '').termine, false);
});

test('printf : une catégorie est réussie quand elle n\'a aucun ko', () => {
  const bilan = lireBilan('printf', fixture('printf.res'));
  assert.equal(bilan.termine, true);
  assert.equal(bilan.total, 15);
  assert.equal(bilan.ok, 8);
  assert.match(bilan.echecs.find((echec) => echec.nom.startsWith('%u'))!.details[0]!, /sortie différente de printf/);
  assert.equal(bilan.rendu.length, 1);
});

test('printf : terminé sans aucune catégorie veut dire tests impossibles', () => {
  assert.equal(lireBilan('printf', 'S\tOK\tMakefile\t\nE\n').incomplet, true);
});

test('gnl : signale les tests qui n\'ont pas pu tourner', () => {
  const contenu = fixture('gnl.res');
  const bilan = lireBilan('gnl', contenu);
  assert.equal(`${bilan.ok}/${bilan.total}`, '9/12');
  assert.equal(bilan.incomplet, true);
  assert.equal(cheminTeste(contenu), '/home/fou/projets/get_next_line');
});

test('push_swap : lit le total de la ligne F', () => {
  const bilan = lireBilan('push_swap', fixture('push_swap.res'));
  assert.equal(`${bilan.ok}/${bilan.total}`, '12/54');
  assert.equal(bilan.echecs.length, 42);
  assert.equal(bilan.incomplet, false);
});

test('comparer : ce qui a été réparé et ce qui a été cassé', () => {
  const avant = lireBilan('libft', 'T\tatoi\tko\t1\t0\nT\titoa\tok\t1\t0\nT\tsplit\tskip\t0\t0\nEND\n');
  const apres = lireBilan('libft', 'T\tatoi\tok\t1\t0\nT\titoa\tcrash\t1\t0\nT\tsplit\tok\t1\t0\nEND\n');
  assert.deepEqual(comparer(avant, apres), { casses: ['ft_itoa'], repares: ['ft_atoi', 'ft_split'] });
});
