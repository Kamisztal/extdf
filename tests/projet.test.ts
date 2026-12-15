import assert from 'node:assert/strict';
import { utimesSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { dateDuCode } from '../src/noyau/code.ts';
import { estDans, projetDuFichier, reconnaitre } from '../src/noyau/projet.ts';
import { dossierTemporaire, ecrire } from './outils.ts';

test('reconnaît les quatre projets', (t) => {
  const racine = dossierTemporaire(t);
  ecrire(racine, {
    'a/libft.h': '',
    'b/Makefile': 'NAME = libftprintf.a\n',
    'b/libft.h': '',
    'c/get_next_line.c': '', 'c/get_next_line.h': '',
    'd/Makefile': 'CC = cc\nNAME\t:= push_swap \n',
    'e/Makefile': 'NAME = minishell\n',
  });
  assert.deepEqual(['a', 'b', 'c', 'd', 'e'].map((d) => reconnaitre(join(racine, d))), ['libft', 'printf', 'gnl', 'push_swap', undefined]);
});

test('un fichier de push_swap/libft appartient à push_swap', (t) => {
  const racine = dossierTemporaire(t);
  ecrire(racine, { 'push_swap/Makefile': 'NAME = push_swap\n', 'push_swap/libft/libft.h': '', 'push_swap/libft/ft_atoi.c': '', 'notes.txt': '' });
  assert.deepEqual(projetDuFichier(join(racine, 'push_swap/libft/ft_atoi.c'), racine), { module: 'push_swap', chemin: join(racine, 'push_swap') });
  assert.equal(projetDuFichier(join(racine, 'notes.txt'), racine), undefined);
});

test('estDans ne confond pas un dossier voisin', () => {
  assert.equal(estDans('/a/libft/x.c', '/a/libft'), true);
  assert.equal(estDans('/a/libft', '/a/libft'), true);
  assert.equal(estDans('/a/libft2/x.c', '/a/libft'), false);
  assert.equal(estDans('/a', '/a/libft'), false);
});

test('dateDuCode ignore le reste du dossier', (t) => {
  const racine = dossierTemporaire(t);
  ecrire(racine, { 'ft_atoi.c': '', 'notes.txt': '', '.git/x.c': '' });
  utimesSync(join(racine, 'ft_atoi.c'), 1000, 1000);
  assert.equal(dateDuCode(racine), 1_000_000);
});
