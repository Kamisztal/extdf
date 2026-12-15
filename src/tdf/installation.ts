import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';

const executer = promisify(execFile);

export const DEPOT_TDF = 'https://github.com/SplatchAFK/testeur_des_fous.git';

/** Sans espace dans le chemin : le module printf de tdf ne les supporte pas. */
export const DOSSIER_EXTENSION = join(homedir(), '.tdf-vscode');

export interface Testeur {
  racine: string;
  /** Vrai pour le clone de l'extension, le seul qu'elle a le droit de mettre à jour. */
  gere: boolean;
}

function estTdf(dossier: string): boolean {
  return existsSync(join(dossier, 'run.sh')) && existsSync(join(dossier, 'moteur', 'version.h'));
}

/** La commande `tdf` note le dossier du testeur sur sa ligne « # racine= ». */
function racineDeLaCommande(commande: string): string | undefined {
  try {
    return /^# racine=(.+)$/m.exec(readFileSync(commande, 'utf8'))?.[1];
  } catch {
    return undefined;
  }
}

async function git(args: string[], signal?: AbortSignal): Promise<void> {
  await executer('git', args, { signal, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
}

export class Installation {
  private readonly dossierClone: string;
  private readonly commande: string;
  private readonly depot: string;

  constructor(
    dossierClone = join(DOSSIER_EXTENSION, 'testeur_des_fous'),
    commande = join(homedir(), '.local', 'bin', 'tdf'),
    depot = DEPOT_TDF,
  ) {
    this.dossierClone = dossierClone;
    this.commande = commande;
    this.depot = depot;
  }

  /** Dans l'ordre : le réglage, la commande `tdf` déjà installée, puis le clone de l'extension. */
  trouver(reglage = ''): Testeur | undefined {
    if (reglage) {
      return estTdf(reglage) ? { racine: reglage, gere: false } : undefined;
    }
    const racine = racineDeLaCommande(this.commande);
    if (racine && racine !== this.dossierClone && estTdf(racine)) {
      return { racine, gere: false };
    }
    return estTdf(this.dossierClone) ? { racine: this.dossierClone, gere: true } : undefined;
  }

  /** Clone à côté puis renomme : un clone interrompu ne laisse pas un testeur à moitié installé. */
  async installer(signal?: AbortSignal): Promise<void> {
    if (estTdf(this.dossierClone)) {
      return;
    }
    const parent = dirname(this.dossierClone);
    mkdirSync(parent, { recursive: true });
    const brouillon = mkdtempSync(join(parent, 'clone-'));
    try {
      await git(['clone', '--quiet', '--depth', '1', this.depot, join(brouillon, 'tdf')], signal);
      if (!estTdf(join(brouillon, 'tdf'))) {
        throw new Error('le dossier téléchargé ne contient pas le testeur des fous');
      }
      rmSync(this.dossierClone, { recursive: true, force: true });
      renameSync(join(brouillon, 'tdf'), this.dossierClone);
    } finally {
      rmSync(brouillon, { recursive: true, force: true });
    }
  }

  async mettreAJour(testeur: Testeur): Promise<void> {
    if (!testeur.gere) {
      throw new Error('ce testeur a été cloné à la main : mets-le à jour avec « tdf maj »');
    }
    await git(['-C', testeur.racine, 'pull', '--quiet', '--ff-only']);
  }
}

export function version(testeur: Testeur): string {
  const entete = readFileSync(join(testeur.racine, 'moteur', 'version.h'), 'utf8');
  return /define TDF_VERSION "([^"]+)"/.exec(entete)?.[1] ?? '?';
}
