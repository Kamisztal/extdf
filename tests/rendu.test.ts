import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { parasites, type Contexte } from '../src/noyau/fichiers.ts';
import { actualiserHeader, dateDeHeader, ecrireHeader, lireHeader, nouveauHeader } from '../src/noyau/header42.ts';
import { lireDepot } from '../src/tdf/git.ts';
import { dossierTemporaire, ecrire } from './outils.ts';

const HEADER_C = `/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   libft.h                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: marvin <marvin.prenom.long@learner.42.f    +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/08/12 15:17:10 by marvin            #+#    #+#             */
/*   Updated: 2026/08/13 09:05:01 by marvin           ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */`;

const HEADER_MAKEFILE = `# **************************************************************************** #
#                                                                              #
#                                                         :::      ::::::::    #
#    Makefile                                           :+:      :+:    :+:    #
#                                                     +:+ +:+         +:+      #
#    By: marvin <marvin@42.fr>                      +#+  +:+       +#+         #
#                                                 +#+#+#+#+#+   +#+            #
#    Created: 2026/10/26 16:42:25 by marvin            #+#    #+#              #
#    Updated: 2026/10/26 16:42:25 by marvin           ###   ########.fr        #
#                                                                              #
# **************************************************************************** #`;

test('header : lu puis réécrit, il est identique au caractère près', () => {
  for (const modele of [HEADER_C, HEADER_MAKEFILE]) {
    const header = lireHeader(`${modele}\n\nint x;\n`)!;
    assert.equal(ecrireHeader(header), modele);
  }
  assert.equal(lireHeader('#include "libft.h"\n'), undefined);
});

test('header : une mise à jour ne touche que le nom, la date et l\'auteur', () => {
  const date = new Date(2026, 11, 15, 9, 4, 7);
  assert.equal(dateDeHeader(date), '2026/12/15 09:04:07');
  const apres = actualiserHeader(HEADER_C, 'libft.h', 'patrick', date)!.split('\n');
  const avant = HEADER_C.split('\n');
  assert.deepEqual(apres.flatMap((ligne, i) => (ligne === avant[i] ? [] : [i])), [8]);
  assert.equal(apres[8]!.length, 80);
  assert.match(apres[8]!, /Updated: 2026\/12\/15 09:04:07 by patrick /);
  assert.match(actualiserHeader(HEADER_C, 'autre.h', 'marvin', date)!.split('\n')[3]!, /^\/\* {3}autre\.h /);
  assert.equal(actualiserHeader('int x;', 'x.c', 'marvin', date), undefined);
});

test('header : toutes les lignes d\'un header neuf font 80 colonnes', () => {
  for (const nom of ['ft_un_nom_de_fichier_vraiment_beaucoup_trop_long_pour_le_header.c', 'Makefile']) {
    for (const ligne of nouveauHeader(nom, { login: 'marvin', mail: 'marvin@student.42.fr' }, new Date()).split('\n')) {
      assert.equal(ligne.length, 80);
    }
  }
});

const LIBFT: Contexte = { module: 'libft', makefiles: 'SRCS = ft_atoi.c ft_itoa.c', inclus: new Set(['libft.h']) };

function refuses(contexte: Contexte, ...chemins: string[]): string[] {
  return parasites(chemins.map((chemin) => ({ chemin, suivi: true })), contexte).map(({ chemin }) => chemin);
}

test('parasites : les mêmes règles que tdf', () => {
  const bons = ['ft_atoi.c', 'ft_itoa.c', 'libft.h', 'Makefile', 'README.md'];
  assert.deepEqual(refuses(LIBFT, ...bons), []);
  const mauvais = ['main.c', 'ft_oublie.c', 'autre.h', 'a.out', '.gitignore', 'tests/ft_atoi.c', 'docs/README.md'];
  assert.deepEqual(refuses(LIBFT, ...bons, ...mauvais, 'testeur_des_fous/run.sh'), mauvais);
  assert.deepEqual(refuses({ ...LIBFT, makefiles: 'SRCS = $(wildcard *.c)' }, 'ft_oublie.c'), []);

  const printf: Contexte = { module: 'printf', makefiles: 'SRCS = ft_printf.c srcs/print_hex.c', inclus: new Set(['ft_printf.h']) };
  assert.deepEqual(refuses(printf, 'ft_printf.c', 'srcs/print_hex.c', 'ft_printf.h', 'libft/Makefile', 'a/b/c.c', 'vieux.h'), ['a/b/c.c', 'vieux.h']);
  assert.deepEqual(refuses({ ...LIBFT, module: 'gnl' }, 'get_next_line.c', 'main.c'), ['main.c']);
  assert.deepEqual(refuses({ ...LIBFT, module: 'push_swap' }, 'srcs/a/sort.c', 'checker'), ['checker']);
});

test('git : sépare ce qui est suivi, nouveau, ignoré, modifié et pas envoyé', async (t) => {
  const racine = dossierTemporaire(t);
  const git = (...args: string[]) => execFileSync('git', ['-C', racine, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { stdio: 'ignore' });
  ecrire(racine, { 'ft_atoi.c': 'a', 'ft_atoi.o': 'o' });
  assert.deepEqual(await lireDepot(racine), { fichiers: [{ chemin: 'ft_atoi.c', suivi: true }] });

  git('init');
  git('add', 'ft_atoi.c');
  assert.deepEqual((await lireDepot(racine)).git, { nonCommites: ['ft_atoi.c'], nonPousses: undefined });
  git('commit', '-m', 'un');
  assert.deepEqual((await lireDepot(racine)).git, { nonCommites: [], nonPousses: undefined });

  ecrire(racine, { '.gitignore': 'secret\n', secret: 'x', 'été.c': 'nouveau', 'ft_atoi.c': 'b' });
  const etat = await lireDepot(racine);
  assert.deepEqual(etat.fichiers.filter(({ suivi }) => !suivi).map(({ chemin }) => chemin.normalize('NFC')).sort(), ['.gitignore', 'été.c']);
  assert.deepEqual(etat.git?.nonCommites, ['ft_atoi.c']);

  // Supprimé du disque, pas encore de git : il n'est plus à rendre.
  rmSync(join(racine, 'ft_atoi.c'));
  assert.equal((await lireDepot(racine)).fichiers.some(({ chemin }) => chemin === 'ft_atoi.c'), false);
});

test('header : l\'identité reprise d\'un autre fichier n\'emporte pas son nom', () => {
  const voisin = lireHeader(nouveauHeader('voisin.c', { login: 'marvin', mail: 'marvin@student.42.fr' }, new Date()))!;
  assert.equal(lireHeader(nouveauHeader('neuf.c', voisin, new Date()))!.fichier, 'neuf.c');
});
