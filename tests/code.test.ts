import assert from 'node:assert/strict';
import { utimesSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { avecCellesQuiSEnServent, chercherDefinitions, fichiersDeCode, ligneDeDefinition } from '../src/noyau/code.ts';
import { dossierTemporaire, ecrire } from './outils.ts';

test('fichiersDeCode ignore le reste du dossier', (t) => {
  const racine = dossierTemporaire(t);
  ecrire(racine, { 'ft_atoi.c': '', 'notes.txt': '', '.git/x.c': '', 'src/Makefile': '' });
  utimesSync(join(racine, 'ft_atoi.c'), 1000, 1000);
  const fichiers = fichiersDeCode(racine);
  assert.deepEqual(fichiers.map(({ chemin }) => chemin).sort(), [join(racine, 'ft_atoi.c'), join(racine, 'src/Makefile')]);
  assert.equal(fichiers.find(({ chemin }) => chemin.endsWith('ft_atoi.c'))?.date, 1_000_000);
});

test('ligneDeDefinition trouve la fonction, pas ses prototypes ni ses appels', () => {
  const source = [
    'char\t**ft_split(char const *s, char c);', '', 'static int\tft_split_mots(char const *s)', '{', '\treturn (ft_split(s, 0) != NULL);', '}', '',
    'char\t**ft_split(char const *s,', '\t\tchar c)', '{', '}',
  ].join('\n');
  assert.equal(ligneDeDefinition(source, 'ft_split'), 7);
  assert.equal(ligneDeDefinition(source, 'ft_itoa'), undefined);
  assert.equal(ligneDeDefinition('  int\tft_itoa(int n)\n{', 'ft_itoa'), 0);
});

test('chercherDefinitions ne regarde que ft_x.c', (t) => {
  const racine = dossierTemporaire(t);
  ecrire(racine, { 'ft_atoi.c': '\nint\tft_atoi(const char *s)\n{\n}\n', 'main.c': 'int\tft_itoa(int n)\n{\n}\n' });
  assert.deepEqual([...chercherDefinitions(fichiersDeCode(racine), ['ft_atoi', 'ft_itoa'])], [['ft_atoi', { chemin: join(racine, 'ft_atoi.c'), ligne: 1 }]]);
});

test('retester une fonction reteste aussi celles qui s\'en servent, de proche en proche', (t) => {
  const racine = dossierTemporaire(t);
  ecrire(racine, {
    'ft_bzero.c': 'void ft_bzero() {}', 'ft_calloc.c': 'void *ft_calloc() { ft_bzero(); }', 'ft_strdup.c': 'char *ft_strdup() { ft_calloc(); }',
    'ft_atoi.c': '/* comme ft_bzero */ // ft_bzero\nint ft_atoi() {}', 'ft_strlen.c': 'int ft_strlen() {}',
  });
  const toutes = ['ft_strlen', 'ft_bzero', 'ft_atoi', 'ft_calloc', 'ft_strdup'];
  assert.deepEqual(avecCellesQuiSEnServent(racine, ['ft_bzero'], toutes), ['ft_bzero', 'ft_calloc', 'ft_strdup']);
  assert.deepEqual(avecCellesQuiSEnServent(racine, ['ft_atoi'], toutes), ['ft_atoi']);
});
