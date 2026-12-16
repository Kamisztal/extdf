import assert from 'node:assert/strict';
import { test } from 'node:test';
import { enLignes } from '../src/noyau/lignes.ts';

test('le journal reçoit des lignes entières, sans couleurs', () => {
  const lignes: string[] = [];
  const sortie = enLignes((ligne) => lignes.push(ligne));
  for (const morceau of ['╭──', '╮\n\x1b[1;3', '2mOK\x1b[0m ft_atoi\r\n\n', 'fin']) {
    sortie.ajouter(morceau);
  }
  assert.deepEqual(lignes, ['╭──╮', 'OK ft_atoi', '']);
  sortie.vider();
  sortie.vider();
  assert.deepEqual(lignes.slice(3), ['fin']);
});
