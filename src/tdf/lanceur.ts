import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { lireBilan } from '../noyau/bilan.ts';
import type { Module, Projet } from '../noyau/projet.ts';
import type { Testeur } from './installation.ts';
import type { Maison } from './maison.ts';

export interface Options {
  testeur: Testeur;
  projet: Projet;
  maison: Maison;
  signal: AbortSignal;
  /** Tout ce que tdf affiche. */
  surSortie: (texte: string) => void;
  /** Nombre de tests déjà terminés, quand tdf le dit au fur et à mesure. */
  surAvance?: (faits: number) => void;
}

export class TestsArretes extends Error {}

interface Recette {
  options: string[];
  resultat: () => string | undefined;
}

function lire(fichier: string): string | undefined {
  try {
    return readFileSync(fichier, 'utf8');
  } catch {
    return undefined;
  }
}

/**
 * Comment obtenir le .res de chaque module sans l'interface de tdf (vérifié sur la 3.9.0).
 * Libft et printf ne l'écrivent dans ~/.testeur_des_fous que depuis l'interface : on le prend
 * à la source. Effet voulu : ces lancements ne touchent pas à la progression du joueur.
 */
function recette(module: Module, temporaire: string, maison: Maison): Recette {
  switch (module) {
    case 'libft':
      // -k garde le dossier de build, qui contient « results » (le futur libft.res).
      return {
        options: ['-k'],
        resultat: () => {
          const build = readdirSync(temporaire).find((nom) => nom.startsWith('testeur_des_fous.'));
          return build && lire(join(temporaire, build, 'results'));
        },
      };
    case 'printf': {
      const machine = join(temporaire, 'printf.res');
      // Sur macOS, ASan refuse detect_leaks=1 et tous les tests s'arrêtent. Le traceur malloc
      // de tdf prend le relais avec --no-sanitize.
      const mac = process.platform === 'darwin' ? ['--no-sanitize'] : [];
      return { options: ['--machine', machine, ...mac], resultat: () => lire(machine) };
    }
    case 'gnl':
    case 'push_swap':
      return { options: [], resultat: () => lire(join(maison.dossier, 'derniere', `${module}.res`)) };
  }
}

function environnement(temporaire: string): NodeJS.ProcessEnv {
  const chemins = [process.env.PATH, join(homedir(), '.local', 'bin')].filter(Boolean);
  return { ...process.env, PATH: chemins.join(delimiter), TMPDIR: temporaire, NO_COLOR: '1' };
}

/** Lance `run.sh <module> --projet <chemin>` sans terminal et rend le contenu du .res. */
export async function lancerTests(options: Options): Promise<string> {
  const { testeur, projet, maison, signal, surSortie, surAvance } = options;
  const temporaire = mkdtempSync(join(tmpdir(), 'tdf-vscode-'));
  const { options: arguments_, resultat } = recette(projet.module, temporaire, maison);
  const suivi = setInterval(() => {
    const contenu = projet.module === 'libft' ? resultat() : undefined;
    if (contenu) {
      surAvance?.(lireBilan('libft', contenu).total);
    }
  }, 400);

  try {
    const code = await executer(
      [join(testeur.racine, 'run.sh'), projet.module, '--projet', projet.chemin, ...arguments_],
      { cwd: projet.chemin, env: environnement(temporaire), signal, surSortie },
    );
    if (signal.aborted) {
      throw new TestsArretes('tests arrêtés');
    }
    const contenu = resultat();
    // 0 : tout est propre. 1 : des tests échouent. Le reste : tdf n'a pas pu travailler.
    if (code > 1 || !contenu || !lireBilan(projet.module, contenu).termine) {
      throw new Error(`tdf s'est arrêté avant la fin (code ${code})`);
    }
    return contenu;
  } finally {
    clearInterval(suivi);
    rmSync(temporaire, { recursive: true, force: true, maxRetries: 3 });
  }
}

interface Execution {
  cwd: string;
  env: NodeJS.ProcessEnv;
  signal: AbortSignal;
  surSortie: (texte: string) => void;
}

function executer(args: string[], { cwd, env, signal, surSortie }: Execution): Promise<number> {
  return new Promise((resoudre, rejeter) => {
    // Groupe à part : tdf lance des dizaines de programmes, il faut pouvoir tous les arrêter.
    const enfant = spawn('bash', args, { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const tuer = (signalUnix: NodeJS.Signals) => {
      try {
        process.kill(-enfant.pid!, signalUnix);
      } catch {
        // Le groupe est déjà terminé.
      }
    };
    let secours: NodeJS.Timeout | undefined;
    const arreter = () => {
      tuer('SIGTERM');
      secours = setTimeout(() => tuer('SIGKILL'), 2000);
    };
    const finir = () => {
      clearTimeout(secours);
      signal.removeEventListener('abort', arreter);
    };

    enfant.stdout.setEncoding('utf8').on('data', surSortie);
    enfant.stderr.setEncoding('utf8').on('data', surSortie);
    enfant.on('error', (erreur) => {
      finir();
      rejeter(erreur);
    });
    enfant.on('close', (code) => {
      finir();
      resoudre(code ?? 130);
    });
    signal.addEventListener('abort', arreter, { once: true });
    if (signal.aborted && enfant.pid) {
      arreter();
    }
  });
}
