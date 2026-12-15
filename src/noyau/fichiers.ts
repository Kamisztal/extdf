import { basename, dirname } from 'node:path';
import type { Module } from './projet.ts';

/** Un fichier du projet, avec son chemin depuis la racine et ce que git en pense. */
export interface FichierDuProjet {
  chemin: string;
  /** Faux : il n'est pas encore dans git. */
  suivi: boolean;
}

export interface Parasite extends FichierDuProjet {
  raison: string;
  /** Un .c à la bonne place, mais oublié dans le Makefile : sûrement un nouveau fichier. */
  aCompiler: boolean;
}

const JAMAIS_COMPILE = 'jamais compilé par le Makefile';

/** Pourquoi ce fichier est en trop, et quoi faire. */
export function expliquer({ raison, suivi, aCompiler }: Parasite): string {
  if (aCompiler) {
    return `${raison} · ajoute-le au Makefile ou retire-le`;
  }
  return suivi ? `${raison} · à retirer avec git rm` : `${raison} · pas dans git, ne l'ajoute pas`;
}

/** Les testeurs qu'on range parfois dans son projet. tdf les ignore aussi. */
const TESTEURS = /(^|\/)(testeur_des_fous|francinette|printfTester|ft_printf_tester|printf-tester|gnlTester|libftTester|Tripouille)[^/]*\//;

const GNL = new Set(['get_next_line.c', 'get_next_line_utils.c', 'get_next_line.h', 'README.md']);

export interface Contexte {
  module: Module;
  /** Contenu des Makefile du projet, mis bout à bout. */
  makefiles: string;
  /** Noms des .h inclus quelque part dans le projet. */
  inclus: ReadonlySet<string>;
}

/**
 * Les fichiers qui n'ont rien à faire dans le rendu, avec les mêmes règles que `tdf_parasites`.
 * On les recalcule pour les montrer tout de suite, sans relancer tdf.
 */
export function parasites(fichiers: FichierDuProjet[], contexte: Contexte): Parasite[] {
  const candidats = fichiers.filter(({ chemin }) => !TESTEURS.test(chemin));
  const compte = new Map<string, number>();
  for (const { chemin } of candidats) {
    const nom = basename(chemin);
    compte.set(nom, (compte.get(nom) ?? 0) + 1);
  }
  return candidats.flatMap((fichier) => {
    const raison = raisonDeRefus(fichier.chemin, (compte.get(basename(fichier.chemin)) ?? 0) > 1, contexte);
    return raison ? [{ ...fichier, raison, aCompiler: raison === JAMAIS_COMPILE }] : [];
  });
}

function raisonDeRefus(chemin: string, enDouble: boolean, contexte: Contexte): string | undefined {
  const nom = basename(chemin);
  if (nom === 'README.md') {
    return chemin === nom ? undefined : 'README en trop : le seul attendu est à la racine';
  }
  if (nom === '.gitignore') {
    return 'pas dans les fichiers à rendre';
  }
  if (nom.endsWith('.h') && enDouble) {
    return `en double : un autre ${nom} existe dans le projet`;
  }
  switch (contexte.module) {
    case 'libft':
      return refusLibft(chemin, contexte);
    case 'printf':
      return refusPrintf(chemin, contexte);
    case 'gnl':
      return GNL.has(chemin) ? undefined : 'pas dans les fichiers à rendre (get_next_line.c, get_next_line_utils.c, get_next_line.h)';
    case 'push_swap':
      return nom === 'Makefile' || /\.[ch]$/.test(nom) ? undefined : 'pas dans les fichiers à rendre (Makefile, *.h, *.c)';
  }
}

function refusLibft(chemin: string, contexte: Contexte): string | undefined {
  if (chemin.includes('/')) {
    return 'dans un sous-dossier : le sujet veut tous les fichiers à la racine';
  }
  if (chemin === 'Makefile' || chemin === 'libft.h') {
    return undefined;
  }
  if (/^ft_.*\.c$/.test(chemin)) {
    return estCompile(chemin, contexte) ? undefined : JAMAIS_COMPILE;
  }
  if (chemin.endsWith('.h')) {
    return 'en-tête en trop : le sujet n\'attend que libft.h';
  }
  return chemin.endsWith('.c') ? 'ne fait pas partie de la Libft (un main de test ?)' : 'pas dans les fichiers à rendre (ft_*.c, libft.h, Makefile, README.md)';
}

function refusPrintf(chemin: string, contexte: Contexte): string | undefined {
  const nom = basename(chemin);
  if (chemin.split('/').length > 2) {
    return 'trop profond : le sujet accepte un seul niveau de dossier';
  }
  if (nom === 'Makefile') {
    return ['.', 'libft'].includes(dirname(chemin)) ? undefined : 'Makefile en trop : seuls celui de la racine et celui de libft/ sont attendus';
  }
  if (nom.endsWith('.c')) {
    return estCompile(chemin, contexte) ? undefined : JAMAIS_COMPILE;
  }
  if (nom.endsWith('.h')) {
    return contexte.inclus.has(nom) ? undefined : 'jamais inclus : fichier inutilisé';
  }
  return 'pas dans les fichiers à rendre (*.c, */*.c, *.h, */*.h, Makefile)';
}

function estCompile(chemin: string, { makefiles }: Contexte): boolean {
  // Avec un wildcard, aucun nom n'est écrit : on ne peut rien en conclure.
  return /wildcard|\*\.c/.test(makefiles) || makefiles.includes(basename(chemin, '.c'));
}
