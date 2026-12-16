import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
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

/** Ce que le Makefile fabrique, quand il le dit clairement. */
function nomProduit(makefile: string): string | undefined {
  const nom = /^NAME[ \t]*[:?+]?=[ \t]*([^#\r\n]*)/m.exec(makefile)?.[1]?.trim();
  return nom && !nom.includes('$') ? nom : undefined;
}

/**
 * Mêmes règles, dans le même ordre, que `est_push_swap`, `est_printf`... dans le run.sh de tdf.
 * Une de plus : un Makefile qui fabrique un programme (« NAME = minishell ») n'est pas pour tdf,
 * même s'il utilise libftprintf.a ou contient un libft.h.
 */
export function reconnaitre(dossier: string): Module | undefined {
  const contient = (fichier: string) => existsSync(join(dossier, fichier));
  const makefile = lireMakefile(dossier);

  if (makefile !== undefined) {
    const nom = nomProduit(makefile);
    if (nom === 'push_swap') {
      return 'push_swap';
    }
    if (nom !== undefined && !nom.endsWith('.a')) {
      return undefined;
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

/** Vrai pour un dossier qui se compile tout seul sans être un projet de tdf : minishell, un jeu, un site... */
function estUnAutreProjet(dossier: string): boolean {
  return ['Makefile', 'makefile', 'GNUmakefile', 'CMakeLists.txt'].some((nom) => existsSync(join(dossier, nom)))
    && reconnaitre(dossier) === undefined;
}

/**
 * Projet qui contient `fichier`, sans remonter plus haut que `racine`.
 * Le plus haut gagne : un fichier de push_swap/libft/ appartient à push_swap, et un fichier
 * de minishell/libft/ n'appartient à aucun projet de tdf.
 */
export function projetDuFichier(fichier: string, racine: string): Projet | undefined {
  let trouve: Projet | undefined;
  let dossier = dirname(fichier);

  while (estDans(dossier, racine)) {
    trouve = projetDans(dossier) ?? (estUnAutreProjet(dossier) ? undefined : trouve);
    const parent = dirname(dossier);
    if (parent === dossier) {
      break;
    }
    dossier = parent;
  }
  return trouve;
}

/** Le dossier ouvert lui-même, sinon son premier sous-dossier reconnu (~/cursus/libft). */
export function premierProjet(dossier: string): Projet | undefined {
  const direct = projetDans(dossier);
  if (direct || estUnAutreProjet(dossier)) {
    return direct;
  }
  return readdirSync(dossier, { withFileTypes: true })
    .filter((entree) => entree.isDirectory() && !entree.name.startsWith('.'))
    .map((entree) => projetDans(join(dossier, entree.name)))
    .find((projet) => projet !== undefined);
}
