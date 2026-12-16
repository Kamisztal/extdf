import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import { cheminTeste, lireBilan, type Bilan } from '../noyau/bilan.ts';
import type { Projet } from '../noyau/projet.ts';
import type { Testeur } from './installation.ts';
import type { Maison } from './maison.ts';
import { dossierTemporaire } from './temporaire.ts';
import { fonctionsQuiFuient, type Traceur } from './traceur.ts';

export interface Options {
  testeur: Testeur;
  projet: Projet;
  maison: Maison;
  signal: AbortSignal;
  /** Libft : seulement ces fonctions (« ft_atoi »). Vide ou absent : tout. */
  fonctions?: string[];
  /** Dossier de la norminette installée par l'extension, pour que tdf vérifie aussi la Norme. */
  dossierNorminette?: string;
  /** Libft : retrouve la ligne des malloc qui fuient. */
  traceur?: Traceur;
  /** Tout ce que tdf affiche. */
  surSortie: (texte: string) => void;
  /** Libft : le résultat en train de se remplir, à chaque test terminé. */
  surAvance?: (bilan: Bilan) => void;
}

export class TestsArretes extends Error {}

interface Recette {
  options: string[];
  resultat: () => string | undefined;
  /** Libft : dossier de build de tdf, gardé jusqu'à la fin du lancement. */
  build?: () => string | undefined;
}

function lire(fichier: string): string | undefined {
  try {
    return readFileSync(fichier, 'utf8');
  } catch {
    return undefined;
  }
}

/**
 * get_next_line et push_swap écrivent dans ~/.testeur_des_fous, à la place du résultat d'avant. Si tdf s'arrête
 * avant d'y toucher, ou si un autre terminal teste un autre projet, ce qu'on y lit n'est pas notre résultat.
 */
function neufSeulement(fichier: string, projet: Projet): () => string | undefined {
  const ecriture = () => statSync(fichier, { throwIfNoEntry: false })?.mtimeMs;
  const avant = ecriture();
  return () => {
    const contenu = ecriture() === avant ? undefined : lire(fichier);
    const teste = contenu && cheminTeste(contenu);
    return teste && teste !== projet.chemin ? undefined : contenu;
  };
}

/**
 * Comment obtenir le .res de chaque module sans l'interface de tdf (vérifié sur la 3.9.0).
 * Libft et printf ne l'écrivent dans ~/.testeur_des_fous que depuis l'interface : on le prend
 * à la source. Effet voulu : ces lancements ne touchent pas à la progression du joueur.
 */
function recette(projet: Projet, temporaire: string, maison: Maison, complet: boolean): Recette {
  const { module } = projet;
  switch (module) {
    case 'libft': {
      const build = () => {
        const nom = readdirSync(temporaire).find((entree) => entree.startsWith('testeur_des_fous.'));
        return nom && join(temporaire, nom);
      };
      // -k garde le dossier de build, qui contient « results » (le futur libft.res).
      // --audit vérifie le Makefile et le rendu même quand des tests échouent.
      return { options: complet ? ['-k', '--audit'] : ['-k'], resultat: () => lire(join(build() ?? '', 'results')), build };
    }
    case 'printf': {
      const machine = join(temporaire, 'printf.res');
      // Sur macOS, ASan refuse detect_leaks=1 et tous les tests s'arrêtent. Le traceur malloc
      // de tdf prend le relais avec --no-sanitize.
      const mac = process.platform === 'darwin' ? ['--no-sanitize'] : [];
      return { options: ['--machine', machine, ...mac], resultat: () => lire(machine) };
    }
    case 'gnl':
    case 'push_swap':
      return { options: [], resultat: neufSeulement(join(maison.dossier, 'derniere', `${module}.res`), projet) };
  }
}

export function environnement(temporaire: string, dossierNorminette = ''): NodeJS.ProcessEnv {
  // À la fin : les programmes de l'étudiant passent avant les nôtres.
  const chemins = [process.env.PATH, join(homedir(), '.local', 'bin'), dossierNorminette].filter(Boolean);
  return { ...process.env, PATH: chemins.join(delimiter), TMPDIR: temporaire, NO_COLOR: '1' };
}

/** Lance `run.sh <module> --projet <chemin>` sans terminal et rend le contenu du .res. */
export async function lancerTests(options: Options): Promise<string> {
  const { testeur, projet, maison, signal, surSortie, surAvance } = options;
  const fonctions = (options.fonctions ?? []).map((nom) => nom.replace(/^ft_/, ''));
  const temporaire = dossierTemporaire();
  const { options: arguments_, resultat, build } = recette(projet, temporaire, maison, fonctions.length === 0);
  let vu = 0;
  const suivi = setInterval(() => {
    const contenu = projet.module === 'libft' ? resultat() : undefined;
    if (contenu && contenu.length !== vu) {
      vu = contenu.length;
      surAvance?.(lireBilan('libft', contenu));
    }
  }, 300);

  try {
    const code = await executer(
      [join(testeur.racine, 'run.sh'), projet.module, ...fonctions, '--projet', projet.chemin, ...arguments_],
      { cwd: projet.chemin, env: environnement(temporaire, options.dossierNorminette), signal, surSortie },
    );
    if (signal.aborted) {
      throw new TestsArretes('tests arrêtés');
    }
    const contenu = resultat();
    // 0 : tout est propre. 1 : des tests échouent. Le reste : tdf n'a pas pu travailler.
    if (code > 1 || !contenu || !lireBilan(projet.module, contenu).termine) {
      throw new Error(`tdf s'est arrêté avant la fin (code ${code}). La raison est dans le journal`);
    }
    return await localiserLesFuites(contenu, build?.(), options);
  } finally {
    clearInterval(suivi);
    rmSync(temporaire, { recursive: true, force: true, maxRetries: 3 });
  }
}

async function localiserLesFuites(contenu: string, build: string | undefined, options: Options): Promise<string> {
  const { traceur, testeur, projet, signal, surSortie } = options;
  if (!traceur || !build || fonctionsQuiFuient(contenu).length === 0) {
    return contenu;
  }
  try {
    return await traceur.completer(contenu, { testeur, projet, build, signal });
  } catch (erreur) {
    if (signal.aborted) {
      throw new TestsArretes('tests arrêtés');
    }
    // Le résultat de tdf reste bon : il manque seulement la ligne du malloc.
    surSortie(`\nLigne des fuites introuvable : ${erreur instanceof Error ? erreur.message : String(erreur)}\n`);
    return contenu;
  }
}

export interface Execution {
  cwd: string;
  env: NodeJS.ProcessEnv;
  signal: AbortSignal;
  surSortie: (texte: string) => void;
}

/** De quoi arrêter tout de suite chaque programme encore en route. */
const enRoute = new Set<() => void>();

/** Quand VS Code se ferme : plus le temps d'attendre que les programmes s'arrêtent d'eux-mêmes. */
export function toutArreter(): void {
  enRoute.forEach((tuer) => tuer());
}

/** Lance bash dans son propre groupe et rend son code de sortie. */
export function executer(args: string[], { cwd, env, signal, surSortie }: Execution): Promise<number> {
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
    const achever = () => tuer('SIGKILL');
    enRoute.add(achever);
    let secours: NodeJS.Timeout | undefined;
    const arreter = () => {
      tuer('SIGTERM');
      secours = setTimeout(achever, 2000);
    };
    const finir = () => {
      clearTimeout(secours);
      enRoute.delete(achever);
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
