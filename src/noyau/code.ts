import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const IGNORES = new Set(['.git', 'node_modules', 'testeur_des_fous', 'tdf']);

/** Les fichiers que tdf regarde pour savoir si le code a changé depuis un test. */
export function estDuCode(nom: string): boolean {
  return nom === 'Makefile' || nom.endsWith('.c') || nom.endsWith('.h');
}

export interface FichierDeCode {
  chemin: string;
  /** Dernière modification, en millisecondes. */
  date: number;
}

export function fichiersDeCode(dossier: string): FichierDeCode[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((entree) => {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) {
      return IGNORES.has(entree.name) ? [] : fichiersDeCode(chemin);
    }
    return entree.isFile() && estDuCode(entree.name) ? [{ chemin, date: statSync(chemin).mtimeMs }] : [];
  });
}

/** Numéro de ligne, à partir de 0, où la fonction est écrite. Ni un appel, ni un prototype. */
export function ligneDeDefinition(source: string, fonction: string): number | undefined {
  const lignes = source.split('\n');
  const debut = new RegExp(`^\\s*[a-zA-Z_][\\w\\s*]*\\b${fonction}\\s*\\(`);
  const index = lignes.findIndex((ligne, i) => {
    if (!debut.test(ligne)) {
      return false;
    }
    // Une signature peut tenir sur plusieurs lignes : on regarde ce qui la termine.
    const fin = /[;{]/.exec(lignes.slice(i, i + 8).join('\n'));
    return fin?.[0] === '{';
  });
  return index < 0 ? undefined : index;
}

export interface Definition {
  chemin: string;
  /** À partir de 0. */
  ligne: number;
}

/** Où chaque fonction est écrite. À 42, ft_atoi est dans ft_atoi.c. */
export function chercherDefinitions(fichiers: FichierDeCode[], fonctions: readonly string[]): Map<string, Definition> {
  const definitions = new Map<string, Definition>();
  for (const { chemin } of fichiers) {
    const fonction = basename(chemin, '.c');
    if (chemin.endsWith('.c') && fonctions.includes(fonction)) {
      const ligne = ligneDeDefinition(readFileSync(chemin, 'utf8'), fonction);
      definitions.set(fonction, { chemin, ligne: ligne ?? 0 });
    }
  }
  return definitions;
}

function sansCommentaires(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
}

/**
 * Les fonctions demandées, plus celles qui les appellent, de proche en proche :
 * casser ft_calloc casse aussi ft_strdup s'il s'en sert.
 */
export function avecCellesQuiSEnServent(projet: string, demandees: string[], toutes: readonly string[]): string[] {
  const sources = new Map<string, string>();
  for (const { chemin } of fichiersDeCode(projet)) {
    const fonction = basename(chemin, '.c');
    if (chemin.endsWith('.c') && toutes.includes(fonction)) {
      sources.set(fonction, sansCommentaires(readFileSync(chemin, 'utf8')));
    }
  }
  const choisies = new Set(demandees);
  // Un Set parcouru avec for…of visite aussi ce qu'on lui ajoute en route.
  for (const appelee of choisies) {
    const appel = new RegExp(`\\b${appelee}\\b`);
    for (const [fonction, source] of sources) {
      if (appel.test(source)) {
        choisies.add(fonction);
      }
    }
  }
  return toutes.filter((fonction) => choisies.has(fonction));
}
