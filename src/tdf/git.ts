import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { FichierDuProjet } from '../noyau/fichiers.ts';

const executer = promisify(execFile);

export interface EtatDuDepot {
  fichiers: FichierDuProjet[];
  /** undefined quand le projet n'est pas dans un dépôt git. */
  git?: {
    /** Fichiers suivis, modifiés depuis le dernier commit. */
    nonCommites: string[];
    /** Commits pas encore envoyés. undefined quand la branche n'est liée à aucun serveur. */
    nonPousses: number | undefined;
  };
}

async function git(dossier: string, ...args: string[]): Promise<string[]> {
  // Sans verrou : l'étudiant peut lancer un commit au même moment.
  const { stdout } = await executer('git', ['--no-optional-locks', '-C', dossier, ...args], { maxBuffer: 32 * 1024 * 1024 });
  return stdout.split('\0').filter(Boolean);
}

/** Ce qu'il y a dans le projet, vu par git : ce qui est ignoré n'apparaît pas. */
export async function lireDepot(dossier: string): Promise<EtatDuDepot> {
  let suivis: string[];
  try {
    suivis = await git(dossier, 'ls-files', '-z');
  } catch {
    return { fichiers: parcourir(dossier).map((chemin) => ({ chemin, suivi: true })) };
  }
  const [supprimes, nouveaux, changes, nonPousses] = await Promise.all([
    git(dossier, 'ls-files', '-z', '--deleted'),
    git(dossier, 'ls-files', '-z', '--others', '--exclude-standard'),
    git(dossier, 'diff', '--name-only', '-z', '--relative', 'HEAD').catch(() => suivis),
    git(dossier, 'rev-list', '--count', '@{upstream}..HEAD').then(([nombre]) => Number(nombre), () => undefined),
  ]);
  // git suit encore un fichier supprimé tant que la suppression n'est pas dans un commit.
  const partis = new Set(supprimes);
  return {
    fichiers: [
      ...suivis.filter((chemin) => !partis.has(chemin)).map((chemin) => ({ chemin, suivi: true })),
      ...nouveaux.filter((chemin) => !estProduit(chemin)).map((chemin) => ({ chemin, suivi: false })),
    ],
    git: { nonCommites: changes, nonPousses },
  };
}

/** Ce que la compilation fabrique : jamais rendu, jamais signalé. */
export function estProduit(nom: string): boolean {
  return /\.(o|a|d)$/.test(nom);
}

function parcourir(dossier: string, prefixe = ''): string[] {
  return readdirSync(join(dossier, prefixe), { withFileTypes: true }).flatMap((entree) => {
    const chemin = prefixe + entree.name;
    if (entree.isDirectory()) {
      return entree.name === '.git' ? [] : parcourir(dossier, `${chemin}/`);
    }
    return estProduit(entree.name) ? [] : [chemin];
  });
}
