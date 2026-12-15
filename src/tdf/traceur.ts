import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { Projet } from '../noyau/projet.ts';
import type { Testeur } from './installation.ts';

const executer = promisify(execFile);
const DELAI = 30_000;

export interface Demande {
  testeur: Testeur;
  projet: Projet;
  /** Dossier de build gardé par tdf (option -k) : il contient la Libft déjà compilée. */
  build: string;
  signal: AbortSignal;
}

/** Les fonctions pour lesquelles tdf a vu de la mémoire jamais libérée. */
export function fonctionsQuiFuient(contenu: string): string[] {
  return contenu
    .split('\n')
    .map((ligne) => ligne.split('\t'))
    .filter(([genre, , etat, , , ...details]) => genre === 'T' && (etat === 'leak' || details.some((detail) => detail.startsWith('(fuite mémoire aussi'))))
    .map(([, nom = '']) => nom);
}

/**
 * Retrouve quel malloc fuit, en rejouant les tests de tdf avec `ressources/traceur.c`.
 * tdf ne donne que le nombre d'octets.
 */
export class Traceur {
  private readonly source: string;

  constructor(source: string) {
    this.source = source;
  }

  /** Le résultat de tdf, avec une ligne M par fuite localisée. Inchangé si rien ne fuit. */
  async completer(contenu: string, demande: Demande): Promise<string> {
    const lignes = (await Promise.all(fonctionsQuiFuient(contenu).map((nom) => this.tracer(nom, demande)))).flat();
    return lignes.length > 0 ? contenu.replace(/^END$/m, () => `${lignes.join('\n')}\nEND`) : contenu;
  }

  private async tracer(nom: string, { testeur, projet, build, signal }: Demande): Promise<string[]> {
    const programme = join(build, `traceur_${nom}`);
    const trace = `${programme}.txt`;
    const options = { signal, timeout: DELAI, maxBuffer: 32 * 1024 * 1024 };
    const tests = join(testeur.racine, 'modules', 'libft', 'src', 'tests.c');

    await executer(process.env.CC || 'cc', [
      '-g', '-w', '-fsanitize=address,undefined', '-fno-omit-frame-pointer',
      `-DT_${nom}`, `-DTDF_TESTS="${tests}"`, '-I', projet.chemin,
      this.source, join(build, 'libtest.a'),
      ...(process.platform === 'darwin' ? ['-Wl,-U,___sanitizer_set_death_callback'] : []),
      '-o', programme,
    ], options);
    try {
      await executer(programme, [], {
        ...options,
        env: { ...process.env, TDF_TRACE: trace, ASAN_OPTIONS: 'detect_leaks=0:allocator_may_return_null=1' },
      });
    } catch (erreur) {
      // Un test en échec rend 1 : c'est normal, la trace est écrite quand même.
      if (signal.aborted || (erreur as { code?: unknown }).code !== 1) {
        throw erreur;
      }
    }
    return readFileSync(trace, 'utf8').split('\n').filter(Boolean).map((ligne) => `M\t${nom}\t${ligne}`);
  }
}
