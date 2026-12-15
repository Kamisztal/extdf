import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const IGNORES = new Set(['.git', 'node_modules', 'testeur_des_fous', 'tdf']);

/** Les fichiers que tdf regarde pour savoir si le code a changé depuis un test. */
export function estDuCode(nom: string): boolean {
  return nom === 'Makefile' || nom.endsWith('.c') || nom.endsWith('.h');
}

/** Date, en millisecondes, du fichier de code modifié le plus récemment. */
export function dateDuCode(dossier: string): number {
  let derniere = 0;
  for (const entree of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory() && !IGNORES.has(entree.name)) {
      derniere = Math.max(derniere, dateDuCode(chemin));
    } else if (entree.isFile() && estDuCode(entree.name)) {
      derniere = Math.max(derniere, statSync(chemin).mtimeMs);
    }
  }
  return derniere;
}
