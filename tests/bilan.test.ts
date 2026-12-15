import assert from 'node:assert/strict';
import { test } from 'node:test';
import { absents, cheminTeste, comparer, echecs, lireBilan, regressions, renduACorriger, toutTeste } from '../src/noyau/bilan.ts';
import { fixture } from './outils.ts';

test('libft : compte les fonctions et garde les détails', () => {
  const bilan = lireBilan('libft', fixture('libft.res'));
  assert.equal(`${bilan.ok}/${bilan.total}`, '40/43');
  assert.equal(bilan.termine, true);
  assert.equal(bilan.incomplet, false);
  assert.deepEqual(echecs(bilan).map(({ nom, type }) => [nom, type]), [['ft_atoi', 'UB'], ['ft_calloc', 'FAUX'], ['ft_split', 'COMPIL']]);
  assert.match(echecs(bilan)[0]!.details[0]!, /^ft_atoi\.c:34:18: runtime error/);
});

test('libft : reconnaît un échec qui vient des tests de tdf', () => {
  const bilan = lireBilan('libft', fixture('libft.res'));
  assert.deepEqual(echecs(bilan).filter((echec) => echec.fauteDuTesteur).map((echec) => echec.nom), ['ft_split']);
});

test('libft : warn compte comme réussi, skip comme absent, les contrôles ko vont dans le rendu', () => {
  const bilan = lireBilan('libft', [
    'P\tsplit\tmissing\tabsent de libft.h', 'P\titoa\twarn\tnoms différents',
    'T\titoa\twarn\t5\t0\tremarque', 'T\tsplit\tskip\t0\t0', 'A\tko\tMakefile à la racine\t', 'END', '',
  ].join('\n'));
  assert.equal(bilan.ok, 1);
  assert.equal(bilan.total, 2);
  assert.deepEqual(absents(bilan), ['ft_split']);
  assert.deepEqual(renduACorriger(bilan), ['prototype de ft_split · absent de libft.h', 'Makefile à la racine']);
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
  assert.match(echecs(bilan).find((echec) => echec.nom.startsWith('%u'))!.details[0]!, /sortie différente de printf/);
  assert.equal(renduACorriger(bilan).length, 1);
  assert.equal(bilan.tests.at(-1)!.nom, 'stress aléatoire : 10000 appels');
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
  assert.equal(echecs(bilan).length, 42);
  assert.equal(bilan.incomplet, false);
});

test('comparer : ce qui a été réparé et ce qui a été cassé', () => {
  const avant = lireBilan('libft', 'T\tatoi\tko\t1\t0\nT\titoa\tok\t1\t0\nT\tsplit\tskip\t0\t0\nEND\n');
  const apres = lireBilan('libft', 'T\tatoi\tok\t1\t0\nT\titoa\tcrash\t1\t0\nT\tsplit\tok\t1\t0\nEND\n');
  assert.deepEqual(comparer(avant, apres), { casses: ['ft_itoa'], repares: ['ft_atoi', 'ft_split'] });
});

test('libft : « non sélectionnée » ne veut pas dire « pas écrite »', () => {
  const bilan = lireBilan('libft', 'T\tatoi\tskip\t0\t0\tnon sélectionnée\nT\titoa\tok\t1\t0\nT\tsplit\tskip\t\t0\nEND\n');
  assert.deepEqual(bilan.tests.map(({ etat }) => etat), ['non teste', 'reussi', 'absent']);
  assert.equal(toutTeste(bilan), false);
});

test('printf : les exemples donnent l\'appel, l\'attendu et l\'obtenu sur de vraies lignes', () => {
  const bilan = lireBilan('printf', [
    'K\tu\tsortie différente de printf\t\t1\t',
    'R\tu\tKO\ttdf_tests_mandatory.c:182\tft_printf("%u\\n", 0u)\t          attendu : "0\\n"  ret=2\\n          obtenu  : "u\\n"  ret=2\\n',
    'C\tu\t%u\t0\t1\t0', 'E', '',
  ].join('\n'));
  assert.deepEqual(bilan.tests[0]!.details, [
    'sortie différente de printf (1 fois)',
    'ft_printf("%u\\n", 0u)\nattendu : "0\\n"  ret=2\nobtenu  : "u\\n"  ret=2',
  ]);
});

test('push_swap : chaque test garde sa section', () => {
  const { tests } = lireBilan('push_swap', fixture('push_swap.res'));
  assert.equal(tests.find(({ nom }) => nom === 'doublon : 3 2 3')?.section, 'Arguments et erreurs');
});

test('regressions : seulement ce qui passait vraiment', () => {
  const avant = lireBilan('libft', 'T\tatoi\tok\t1\t0\nT\titoa\tskip\t0\t0\tnon sélectionnée\nT\tsplit\tko\t1\t0\nEND\n');
  const apres = lireBilan('libft', 'T\tatoi\tub\t1\t0\nT\titoa\tko\t1\t0\nT\tsplit\tko\t1\t0\nEND\n');
  assert.deepEqual(regressions(avant, apres), ['ft_atoi']);
});

test('regressions : un titre tiré au hasard n\'alerte pas si le score de push_swap n\'a pas baissé', () => {
  const avant = lireBilan('push_swap', 'L\tKO\t100 nombres : 99 essais ratés\t\nF\t5\t1\t/p\n');
  const pareil = lireBilan('push_swap', 'L\tKO\t100 nombres : 98 essais ratés\t\nF\t5\t1\t/p\n');
  const pire = lireBilan('push_swap', 'L\tKO\tdoublon\t\nF\t4\t2\t/p\n');
  assert.deepEqual(regressions(avant, pareil), []);
  assert.deepEqual(regressions(avant, pire), ['doublon']);
});
