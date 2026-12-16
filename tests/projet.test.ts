import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { estDans, premierProjet, projetDuFichier, reconnaitre } from '../src/noyau/projet.ts';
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

test('la Libft rangée dans un autre projet n\'est pas un projet à tester', (t) => {
  const racine = dossierTemporaire(t);
  ecrire(racine, {
    'minishell/Makefile': 'NAME = minishell\nLIBS = libft/libft.a printf/libftprintf.a\n',
    'minishell/libft/libft.h': '', 'minishell/libft/Makefile': 'NAME = libft.a\n', 'minishell/libft/ft_atoi.c': '',
    'jeu/CMakeLists.txt': '', 'jeu/lib/libft/libft.h': '', 'jeu/lib/libft/ft_atoi.c': '',
    'cursus/libft/libft.h': '', 'cursus/libft/ft_atoi.c': '', 'cursus/minishell/Makefile': 'NAME = minishell\n',
  });
  assert.equal(reconnaitre(join(racine, 'minishell')), undefined);
  assert.equal(premierProjet(join(racine, 'minishell')), undefined);
  assert.equal(projetDuFichier(join(racine, 'minishell/libft/ft_atoi.c'), racine), undefined);
  assert.equal(projetDuFichier(join(racine, 'jeu/lib/libft/ft_atoi.c'), racine), undefined);
  // Un dossier qui range plusieurs projets, ou la Libft ouverte directement : rien ne change.
  assert.equal(premierProjet(join(racine, 'cursus'))?.module, 'libft');
  assert.equal(projetDuFichier(join(racine, 'cursus/libft/ft_atoi.c'), racine)?.module, 'libft');
  assert.equal(premierProjet(join(racine, 'minishell/libft'))?.module, 'libft');
});
