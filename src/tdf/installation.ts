import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';

const executer = promisify(execFile);

export const DEPOT_TDF = 'https://github.com/SplatchAFK/testeur_des_fous.git';

/** La plus ancienne version dont l'extension sait lire les résultats. */
export const VERSION_MINIMALE = '3.9.0';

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

/** Le travail de l'étudiant, rangé par tdf dans son propre dossier. La même liste est dans ressources/desinstaller.js. */
export const TRAVAIL = ['exam', 'banque_travail'];

/** Vérifier s'il y a une mise à jour prend une seconde. Au-delà, le réseau est coupé ou bloqué. */
const DELAI_MISE_A_JOUR = 60_000;

/** Le clone de l'extension ne peut plus avancer : il faut le refaire. Rien à voir avec le réseau. */
export class CloneAbime extends Error {}

async function git(args: string[], options: { signal?: AbortSignal; timeout?: number } = {}): Promise<void> {
  await executer('git', args, {
    ...options,
    // Sous 1 Ko/s pendant 15 secondes, git abandonne au lieu d'attendre pour rien.
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_HTTP_LOW_SPEED_LIMIT: '1000', GIT_HTTP_LOW_SPEED_TIME: '15' },
  });
}

/** Met le contenu de `neuf` dans `dossier`. Le travail de l'étudiant ne bouge pas : rien ne peut le perdre en route. */
function remplacer(dossier: string, neuf: string): void {
  mkdirSync(dossier, { recursive: true });
  for (const nom of readdirSync(dossier).filter((entree) => !TRAVAIL.includes(entree))) {
    rmSync(join(dossier, nom), { recursive: true, force: true });
  }
  // run.sh en dernier : sans lui, le testeur n'est pas reconnu. Une coupure au milieu se répare en réinstallant.
  const entrees = readdirSync(neuf).filter((entree) => entree !== 'run.sh');
  for (const nom of [...entrees, 'run.sh'].filter((entree) => !existsSync(join(dossier, entree)))) {
    renameSync(join(neuf, nom), join(dossier, nom));
  }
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

  /**
   * Dans l'ordre : le réglage, la commande `tdf` déjà installée, le clone de l'extension, puis un
   * testeur voisin que l'étudiant a accepté.
   */
  trouver(reglage = '', projet?: string, acceptes: readonly string[] = []): Testeur | undefined {
    if (reglage) {
      return estTdf(reglage) ? { racine: reglage, gere: false } : undefined;
    }
    const racine = racineDeLaCommande(this.commande);
    if (racine && racine !== this.dossierClone && estTdf(racine)) {
      return { racine, gere: false };
    }
    if (estTdf(this.dossierClone)) {
      return { racine: this.dossierClone, gere: true };
    }
    const voisin = this.voisin(projet);
    return voisin && acceptes.includes(voisin) ? { racine: voisin, gere: false } : undefined;
  }

  /**
   * Un testeur cloné à côté du projet sans installer la commande, comme le conseille le README de tdf.
   * VS Code n'a demandé confiance que pour le projet : on ne lance pas ce dossier sans l'accord de l'étudiant.
   */
  voisin(projet?: string): string | undefined {
    return [...(projet ? [dirname(projet), projet] : []), homedir()].map((dossier) => join(dossier, 'testeur_des_fous')).find(estTdf);
  }

  /** Clone à côté, puis met en place : un clone interrompu ne laisse pas un testeur à moitié installé. */
  async installer(signal?: AbortSignal): Promise<void> {
    const parent = dirname(this.dossierClone);
    mkdirSync(parent, { recursive: true });
    const brouillon = mkdtempSync(join(parent, 'clone-'));
    try {
      await git(['clone', '--quiet', '--depth', '1', this.depot, join(brouillon, 'tdf')], { signal });
      if (!estTdf(join(brouillon, 'tdf'))) {
        throw new Error('le dossier téléchargé ne contient pas le testeur des fous');
      }
      remplacer(this.dossierClone, join(brouillon, 'tdf'));
    } finally {
      rmSync(brouillon, { recursive: true, force: true });
    }
  }

  /** `signal` n'arrête que le téléchargement : la mise en place dure un instant et va toujours au bout. */
  async mettreAJour(testeur: Testeur, signal?: AbortSignal): Promise<void> {
    if (!testeur.gere) {
      throw new Error('ce testeur a été cloné à la main : mets-le à jour avec « tdf maj »');
    }
    if (!existsSync(join(testeur.racine, '.git'))) {
      throw new CloneAbime('le dossier de tdf n\'est plus un dépôt git');
    }
    await git(['-C', testeur.racine, 'fetch', '--quiet'], { signal, timeout: DELAI_MISE_A_JOUR });
    try {
      await git(['-C', testeur.racine, 'merge', '--quiet', '--ff-only', '@{upstream}']);
    } catch (erreur) {
      throw new CloneAbime('des fichiers de tdf ont été modifiés ou abîmés', { cause: erreur });
    }
  }
}

export function version(testeur: Testeur): string {
  const entete = readFileSync(join(testeur.racine, 'moteur', 'version.h'), 'utf8');
  return /define TDF_VERSION "([^"]+)"/.exec(entete)?.[1] ?? '?';
}

export function tropAncien(testeur: Testeur): boolean {
  const nombres = (texte: string) => texte.split('.').map((morceau) => Number.parseInt(morceau, 10) || 0);
  const [actuelle, minimale] = [nombres(version(testeur)), nombres(VERSION_MINIMALE)];
  const rang = minimale.findIndex((nombre, i) => nombre !== (actuelle[i] ?? 0));
  return rang >= 0 && (actuelle[rang] ?? 0) < minimale[rang]!;
}
