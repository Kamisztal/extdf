import { execFile } from 'node:child_process';
import { accessSync, constants, mkdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { lireRapport, type FichierVerifie } from '../noyau/norme.ts';
import { DOSSIER_EXTENSION } from './installation.ts';

const executer = promisify(execFile);

/** La norminette 3.3.60 demande Python 3.10. */
const PYTHONS = ['python3', 'python3.14', 'python3.13', 'python3.12', 'python3.11', 'python3.10'];
const VERSION_SUFFISANTE = 'import sys, venv, ensurepip; sys.exit(sys.version_info < (3, 10))';

function executable(fichier: string): boolean {
  try {
    accessSync(fichier, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

interface EchecDeCommande {
  code?: number | string;
  stdout?: string;
  stderr?: string;
}

/** Trouve la norminette, l'installe dans le dossier de l'extension, et la lance. */
export class Norminette {
  private readonly dossier: string;
  private readonly chemins: string[];

  constructor(dossier = join(DOSSIER_EXTENSION, 'norminette'), chemins?: string[]) {
    this.dossier = dossier;
    this.chemins = chemins ?? [
      ...(process.env.PATH ?? '').split(delimiter),
      join(homedir(), '.local', 'bin'),
      // Là où le menu de tdf installe la sienne.
      join(homedir(), '.testeur_des_fous', 'norminette', 'bin'),
    ].filter(Boolean);
  }

  /** Celle de l'étudiant d'abord : à 42, c'est la version de l'école. */
  trouver(): string | undefined {
    return [...this.chemins, join(this.dossier, 'bin')].map((chemin) => join(chemin, 'norminette')).find(executable);
  }

  /** Installe ou met à jour celle de l'extension, dans un environnement Python à part. */
  async installer(): Promise<void> {
    const python = await this.python();
    const premiereFois = !executable(join(this.dossier, 'bin', 'norminette'));
    mkdirSync(dirname(this.dossier), { recursive: true });
    try {
      await executer(python, ['-m', 'venv', this.dossier]);
      await executer(join(this.dossier, 'bin', 'python3'), [
        '-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', '--upgrade', 'norminette',
      ]);
    } catch (erreur) {
      // Une mise à jour ratée laisse la version d'avant en place.
      if (premiereFois) {
        rmSync(this.dossier, { recursive: true, force: true });
      }
      throw new Error((erreur as EchecDeCommande).stderr?.trim().split('\n').at(-1) || String(erreur), { cause: erreur });
    }
  }

  async verifier(fichiers: string[], signal?: AbortSignal): Promise<FichierVerifie[]> {
    const commande = this.trouver();
    if (!commande || fichiers.length === 0) {
      return [];
    }
    return lireRapport(await this.lancer(commande, fichiers, signal));
  }

  private async lancer(commande: string, fichiers: string[], signal?: AbortSignal): Promise<string> {
    try {
      const { stdout } = await executer(commande, ['-f', 'json', ...fichiers], { signal, maxBuffer: 32 * 1024 * 1024 });
      return stdout;
    } catch (erreur) {
      const { code, stdout, stderr } = erreur as EchecDeCommande;
      // 1 : des erreurs de norme. C'est un résultat, pas une panne.
      if (code === 1 && stdout?.startsWith('{')) {
        return stdout;
      }
      throw new Error(stderr?.trim().split('\n').at(-1) || String(erreur), { cause: erreur });
    }
  }

  private async python(): Promise<string> {
    for (const python of PYTHONS) {
      try {
        await executer(python, ['-c', VERSION_SUFFISANTE]);
        return python;
      } catch {
        // Absent, trop vieux ou sans venv : on essaie le suivant.
      }
    }
    throw new Error('il faut Python 3.10 ou plus récent, avec le module venv');
  }
}
