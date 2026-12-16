import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ACTIONS, GROUPES, lireDemande } from '../src/ui/reglages/options.ts';
import { ecrirePage } from '../src/ui/reglages/page.ts';

const { contributes } = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'package.json'), 'utf8')) as {
  contributes: {
    commands: { command: string }[];
    configuration: { properties: Record<string, { type: string; default: unknown }> };
  };
};

/** Le thème et les icônes sont des réglages de VS Code ; les projets coupés sont notés par l'extension. */
const HORS_REGLAGES = ['theme', 'icones', 'projet'];

test('la page montre tous les réglages de package.json, et rien d\'autre', () => {
  const properties = Object.entries(contributes.configuration.properties);
  const interrupteurs = properties.filter(([, { type }]) => type === 'boolean').map(([nom]) => nom.replace('tdf.', ''));
  const affiches = GROUPES.flatMap(({ options }) => options.map(({ id }) => id));
  assert.deepEqual(affiches.filter((id) => !HORS_REGLAGES.includes(id)).sort(), interrupteurs.sort());
  for (const { id } of GROUPES.flatMap(({ champs }) => champs ?? [])) {
    assert.equal(contributes.configuration.properties[`tdf.${id}`]?.type, 'string');
  }
  const commandes = contributes.commands.map(({ command }) => command);
  assert.deepEqual(Object.keys(ACTIONS).filter((commande) => !commandes.includes(commande)), []);
});

test('la page refuse tout ce qui n\'est pas prévu', () => {
  assert.deepEqual(lireDemande({ type: 'basculer', id: 'watch' }), { type: 'basculer', id: 'watch' });
  assert.deepEqual(lireDemande({ type: 'ecrire', id: 'login', valeur: ' pmisztal ' }), { type: 'ecrire', id: 'login', valeur: 'pmisztal' });
  assert.deepEqual(lireDemande({ type: 'ecrire', id: 'email', valeur: '' }), { type: 'ecrire', id: 'email', valeur: '' });
  for (const mauvaise of [
    undefined, null, {}, { type: 'basculer', id: 'dossierTesteur' }, { type: 'lancer', commande: 'workbench.action.quit' }, { type: 'lancer', commande: 'toString' },
    { type: 'ecrire', id: 'login', valeur: 'a */ b' }, { type: 'ecrire', id: 'email', valeur: 'pas un mail' }, { type: 'ecrire', id: 'login', valeur: 3 },
  ]) {
    assert.equal(lireDemande(mauvaise), undefined);
  }
});

test('chaque option de la page a son interrupteur et son explication', () => {
  const page = ecrirePage({ source: 'vscode:', styles: ['s'], scripts: ['j'], titre: 't', fou: 'f', icones: [] });
  for (const { id, texte } of GROUPES.flatMap(({ options }) => options)) {
    assert.ok(page.includes(`data-option="${id}"`));
    assert.ok(texte.length > 20);
  }
  assert.doesNotMatch(page, /style="|<script>/);
});
