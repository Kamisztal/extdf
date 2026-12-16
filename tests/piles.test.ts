import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { Piles } from '../media/piles/piles.js';
import { lireCoups, lireNombres, melanger, palier } from '../src/noyau/piles.ts';
import { PushSwap } from '../src/tdf/pushSwap.ts';
import { lireDemande } from '../src/ui/piles/page.ts';
import { dossierTemporaire, ecrire } from './outils.ts';

const OPERATIONS = ['sa', 'sb', 'ss', 'pa', 'pb', 'ra', 'rb', 'rr', 'rra', 'rrb', 'rrr'];

test('l\'exemple du sujet : 2 1 3 6 5 8 est trié en 12 coups', () => {
  const piles = new Piles([2, 1, 3, 6, 5, 8], ['sa', 'pb', 'pb', 'pb', 'ra', 'rb', 'rra', 'rrb', 'sa', 'pa', 'pa', 'pa']);
  piles.allerA(4);
  assert.deepEqual([piles.a, piles.b], [[6, 5, 8], [3, 2, 1]]);
  piles.allerA(99);
  assert.deepEqual(piles.a, [1, 2, 3, 5, 6, 8]);
  assert.equal(piles.fini && piles.trie, true);
});

test('revenir en arrière retombe toujours sur le même état, même avec des coups sans effet', () => {
  const hasard = suite(7);
  const coups = Array.from({ length: 300 }, () => OPERATIONS[Math.floor(hasard() * 11)]!);
  const nombres = [4, 2, 5, 1, 3];
  const piles = new Piles(nombres, coups);
  const etats = [JSON.stringify([piles.a, piles.b])];
  while (!piles.fini) {
    piles.avancer();
    etats.push(JSON.stringify([piles.a, piles.b]));
  }
  for (let rang = 299; rang >= 0; rang--) {
    piles.reculer();
    assert.equal(JSON.stringify([piles.a, piles.b]), etats[rang], `coup ${rang}`);
  }
  for (const rang of [250, 10, 180, 0, 300]) {
    piles.allerA(rang);
    assert.equal(JSON.stringify([piles.a, piles.b]), etats[rang]);
  }
});

test('nombres, coups et paliers', () => {
  assert.deepEqual(melanger(100).sort((a, b) => a - b), Array.from({ length: 100 }, (_, i) => i + 1));
  assert.deepEqual(lireNombres(' 3 "1 -2",+7 '), [3, 1, -2, 7]);
  for (const mauvais of ['', '1 1', '1 a', '2147483648', '--simple 1', '1.5']) {
    assert.equal(lireNombres(mauvais), undefined);
  }
  assert.deepEqual(lireCoups('sa\npb\n'), { coups: ['sa', 'pb'] });
  assert.deepEqual(lireCoups(''), { coups: [] });
  assert.deepEqual(lireCoups('sa\nhello\npb\n'), { coups: ['sa'], intrus: 'hello' });
  assert.equal(palier(100, 699), 'excellent (moins de 700)');
  assert.equal(palier(500, 8000), 'passe (moins de 12000)');
  assert.equal(palier(100, 2000), 'trop : il en faut moins de 2000');
  assert.equal(palier(5, 12), undefined);
  assert.equal(lireDemande({ type: 'melanger', taille: 7, strategie: '' }), undefined);
  assert.equal(lireDemande({ type: 'lancer', texte: '2 1', strategie: '; rm' }), undefined);
  assert.deepEqual(lireDemande({ type: 'lancer', texte: '2 1', strategie: '--simple' }), { type: 'lancer', nombres: [2, 1], strategie: '--simple' });
});

test('compile dans une copie et explique ce qui ne va pas', async (t) => {
  const racine = dossierTemporaire(t);
  const main = (corps: string) => `#include <stdio.h>\n#include <stdlib.h>\nint main(int ac, char **av)\n{\n\t(void)ac; (void)av;\n${corps}\n}\n`;
  const projet = { module: 'push_swap', chemin: join(racine, 'push_swap') } as const;
  const programme = async (corps: string) => {
    ecrire(projet.chemin, { 'Makefile': 'NAME = push_swap\nall:\n\tcc main.c -o push_swap\n', 'main.c': main(corps) });
    const pushSwap = new PushSwap();
    t.after(() => pushSwap.dispose());
    return pushSwap.lancer(projet, [2, 1], '--simple');
  };
  assert.deepEqual(await programme('\tprintf("%s\\n", av[1][2] == \'s\' && ac == 4 ? "sa" : "non"); return (0);'), { coups: ['sa'], probleme: undefined });
  assert.deepEqual(readdirSync(projet.chemin).sort(), ['Makefile', 'main.c']);
  assert.match((await programme('\tfprintf(stderr, "Error\\n"); return (1);')).probleme!, /« Error »/);
  assert.match((await programme('\tabort();')).probleme!, /planté \(SIGABRT\)/);
  assert.match((await programme('\tputs("bonjour"); return (0);')).probleme!, /« bonjour » n'est pas un coup/);
  await assert.rejects(programme('\toups'), /ne compile pas : .*error/);
  assert.equal(existsSync(join(projet.chemin, 'push_swap')), false);
});

/** Un hasard toujours identique : un test qui échoue doit échouer à chaque fois. */
function suite(graine: number): () => number {
  let etat = graine;
  return () => {
    etat = (etat * 1103515245 + 12345) % 2147483648;
    return etat / 2147483648;
  };
}
