import assert from 'node:assert/strict';
import { chmodSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { aSouligner, indiceDeColonne, lireRapport } from '../src/noyau/norme.ts';
import { Norminette } from '../src/tdf/norminette.ts';
import { dossierTemporaire, ecrire } from './outils.ts';

/** Vraie sortie de la norminette 3.3.60. */
const RAPPORT = '{"files":[{"path":"/p/t.c","status":"Error","errors":[{"name":"SPC_BFR_PAR","text":"Missing space before parenthesis (brace/bracket)","level":"Error","highlights":[{"lineno":10,"column":11,"length":null,"hint":null}]},{"name":"PARSING_ERROR","text":"Error: Nested parentheses, braces or brackets are not correctly closed","level":"Error","highlights":[]}]},{"path":"/p/ok.c","status":"OK","errors":[]}]}\n';

test('lit le rapport, même sans position', () => {
  const [faux, propre] = lireRapport(RAPPORT);
  assert.deepEqual(faux!.erreurs.map(({ code, ligne, colonne }) => [code, ligne, colonne]), [['SPC_BFR_PAR', 10, 11], ['PARSING_ERROR', 1, 1]]);
  assert.deepEqual(propre, { chemin: '/p/ok.c', erreurs: [] });
});

test('les colonnes de la norminette comptent les tabulations jusqu\'au multiple de 4', () => {
  assert.equal(indiceDeColonne('\treturn(a);', 11), 7);
  assert.equal(indiceDeColonne('\tint\tb[2]; ', 14), 10);
  assert.equal(indiceDeColonne('abc', 1), 0);
  assert.equal(indiceDeColonne('abc', 99), 3);
});

test('souligne un mot, des espaces ou un signe entier', () => {
  assert.deepEqual(aSouligner('  int\tx;', 3), [2, 5]);
  assert.deepEqual(aSouligner('a =  b;', 4), [3, 5]);
  assert.deepEqual(aSouligner('a(b);', 2), [1, 2]);
  assert.deepEqual(aSouligner('', 1), [0, 1]);
});

test('lance la norminette : code 1 est un résultat, le reste une panne', async (t) => {
  const racine = dossierTemporaire(t);
  const poser = (script: string) => {
    ecrire(racine, { 'bin/norminette': `#!/bin/sh\n${script}\n` });
    chmodSync(join(racine, 'bin/norminette'), 0o755);
  };
  const norminette = new Norminette(join(racine, 'ext'), [join(racine, 'bin')]);
  assert.equal(norminette.trouver(), undefined);
  assert.deepEqual(await norminette.verifier(['/p/t.c']), []);

  poser(`echo '${RAPPORT.trim()}' ; exit 1`);
  assert.equal(norminette.trouver(), join(racine, 'bin/norminette'));
  assert.equal((await norminette.verifier(['/p/t.c']))[0]!.erreurs.length, 2);

  poser('echo "cassée" >&2 ; exit 1');
  await assert.rejects(norminette.verifier(['/p/t.c']), /cassée/);
});
