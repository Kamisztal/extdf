/** Lire ce que l'examshell de tdf écrit (modules/exam/src/exam.c). L'extension n'écrit jamais ces fichiers. */

/** La session en cours, notée par tdf dans exam/etat à chaque exercice et à chaque grademe. */
export interface Session {
  mode: 'examen' | 'entrainement' | 'serie';
  niveau: number;
  exercice: string;
  /** Millisecondes depuis 1970. */
  debut: number;
  /** Fin du chrono, ou undefined quand il n'y en a pas. */
  fin?: number;
  /** Examen : sur 100. Série : nombre d'exercices passés. */
  points: number;
  /** Échecs sur cet exercice. */
  echecs: number;
  reussis: number;
  langue: number;
}

const MODES = ['examen', 'entrainement', 'serie'] as const;

/** Ordre de `state_save` : actif mode niveau exo debut limite points echecs total triches dernier reussis attente trace langue. */
export function lireEtat(contenu: string): Session | undefined {
  const champs = contenu.trim().split(/\s+/);
  if (champs.length !== 15 || champs[0] !== '1') {
    return undefined;
  }
  const nombre = (rang: number) => Number(champs[rang]);
  const mode = MODES[nombre(1)];
  const exercice = champs[3]!;
  if (!mode || !/^\w+$/.test(exercice) || Number.isNaN(nombre(4))) {
    return undefined;
  }
  const debut = nombre(4) * 1000;
  const limite = nombre(5) * 1000;
  return {
    mode,
    niveau: nombre(2),
    exercice,
    debut,
    fin: limite > 0 ? debut + limite : undefined,
    points: nombre(6),
    echecs: nombre(7),
    reussis: nombre(11),
    langue: nombre(14),
  };
}

/** 10 799 000 ms devient « 2:59:59 ». */
export function duree(millisecondes: number): string {
  const secondes = Math.max(0, Math.floor(millisecondes / 1000));
  const deux = (nombre: number) => String(nombre).padStart(2, '0');
  return `${Math.floor(secondes / 3600)}:${deux(Math.floor(secondes / 60) % 60)}:${deux(secondes % 60)}`;
}

/** Langues des sujets, dans l'ordre de tdf (moteur/langue.c). */
const LANGUES = ['fr', 'en', 'es', 'de', 'it', 'pt', 'tr', 'ru'];

export function codeDeLangue(numero: number): string {
  return LANGUES[numero] ?? 'fr';
}

export const SOURCES = { exam: 'Exam', libft: 'Entraînement Libft', printf: 'Entraînement printf', noel: 'Défis de Noël' } as const;
export type Source = keyof typeof SOURCES;

export interface Exercice {
  source: Source;
  nom: string;
  niveau: number;
  fait: boolean;
  notion: string;
}

/** Sortie de `--banque-liste` : B, source, nom, niveau, fait, notion, jour. tdf cache lui-même les défis des jours à venir. */
export function lireListe(sortie: string): Exercice[] {
  return sortie
    .split('\n')
    .map((ligne) => ligne.split('\t'))
    .filter((champs) => champs.length >= 6 && champs[0] === 'B' && Object.hasOwn(SOURCES, champs[1]!) && /^\w+$/.test(champs[2]!))
    .map(([, source, nom = '', niveau, fait, notion = '']) => ({
      source: source as Source, nom, niveau: Number(niveau), fait: fait === '1', notion,
    }));
}

/** Fichiers demandés, dans le fichier « meta » d'un exercice. */
export function fichiersDemandes(meta: string): string[] {
  const liste = /^fichiers=(.*)$/m.exec(meta)?.[1] ?? '';
  return liste.split(/[\s,]+/).filter((nom) => /^[\w.-]+\.[ch]$/.test(nom));
}

export interface Sujet {
  /** « Fichiers attendus », « Fonctions permises »... */
  fiche: { nom: string; valeur: string }[];
  texte: string;
}

/** Un sujet commence par quelques lignes « nom : valeur », fermées par un trait. */
export function lireSujet(contenu: string): Sujet {
  const [tete = '', ...reste] = contenu.split(/^-{10,}\s*$/m);
  if (reste.length === 0) {
    return { fiche: [], texte: contenu.trim() };
  }
  const fiche = [...tete.matchAll(/^(.+?)\s*:\s*(.+)$/gm)].map(([, nom = '', valeur = '']) => ({ nom, valeur }));
  return { fiche, texte: reste.join('').trim() };
}

export interface Correction {
  verdict: 'reussi' | 'rate' | 'memoire non verifiee' | 'impossible';
  /** Ce que tdf a écrit, sans ses cadres. */
  detail: string;
}

/** Le compilateur d'Apple n'a pas la détection de fuites que tdf exige : son refus ne dit rien du code. */
const SANS_FUITES = /detect_leaks is not supported/;
/** Le testeur lui-même ne compile pas : malloc.h n'existe que sous Linux. */
const TESTEUR_EN_PANNE = /'malloc\.h' file not found|libtest\.a'/;

/** Sortie de `--banque-corriger`. tdf rend 0 quand l'exercice est réussi. */
export function lireCorrection(sortie: string, code: number): Correction {
  const detail = sortie
    .split('\n')
    .filter((ligne) => !/[═║]|^\s+\S+\s+\d+\/\d+ \S+$|^ {3}(Correction de|Grading) |^\s*trace ?:|^==\d+==\s*$/.test(ligne))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (code === 0) {
    return { verdict: 'reussi', detail };
  }
  if (SANS_FUITES.test(sortie)) {
    // Pour un exercice d'exam, tdf ne cherche les fuites qu'après avoir comparé toutes les sorties.
    return /^ {2}(mémoire|memory) ?:/m.test(sortie)
      ? { verdict: 'memoire non verifiee', detail: '' }
      : { verdict: 'impossible', detail: '' };
  }
  return TESTEUR_EN_PANNE.test(sortie) ? { verdict: 'impossible', detail: '' } : { verdict: 'rate', detail };
}
