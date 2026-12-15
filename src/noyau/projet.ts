import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

export type Module = 'libft' | 'printf' | 'gnl' | 'push_swap';

export interface Projet {
  module: Module;
  /** Chemin réel du dossier, comme tdf le note dans ses fichiers (`pwd -P`). */
  chemin: string;
}

export const NOMS: Record<Module, string> = {
  libft: 'Libft',
  printf: 'ft_printf',
  gnl: 'get_next_line',
  push_swap: 'push_swap',
};

function lireMakefile(dossier: string): string | undefined {
  try {
    return readFileSync(join(dossier, 'Makefile'), 'utf8');
  } catch {
    return undefined;
  }
}

/** Mêmes règles, dans le même ordre, que `est_push_swap`, `est_printf`... dans le run.sh de tdf. */
export function reconnaitre(dossier: string): Module | undefined {
  const contient = (fichier: string) => existsSync(join(dossier, fichier));
  const makefile = lireMakefile(dossier);

  if (makefile !== undefined) {
    if (/^NAME\s*[:?+]?=\s*push_swap\s*$/m.test(makefile)) {
      return 'push_swap';
    }
    if (contient('ft_printf.h') || makefile.includes('libftprintf')) {
      return 'printf';
    }
  }
  if (contient('libft.h')) {
    return 'libft';
  }
  if (contient('get_next_line.c') && contient('get_next_line.h')) {
    return 'gnl';
  }
  return undefined;
}

export function projetDans(dossier: string): Projet | undefined {
  const module = reconnaitre(dossier);
  return module && { module, chemin: realpathSync(dossier) };
}

export function estDans(chemin: string, dossier: string): boolean {
  const rel = relative(dossier, chemin);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && rel !== chemin);
}

/**
 * Projet qui contient `fichier`, sans remonter plus haut que `racine`.
 * Le plus haut gagne : un fichier de push_swap/libft/ appartient à push_swap.
 */
export function projetDuFichier(fichier: string, racine: string): Projet | undefined {
  let trouve: Projet | undefined;
  let dossier = dirname(fichier);

  while (estDans(dossier, racine)) {
    trouve = projetDans(dossier) ?? trouve;
    const parent = dirname(dossier);
    if (parent === dossier) {
      break;
    }
    dossier = parent;
  }
  return trouve;
}
