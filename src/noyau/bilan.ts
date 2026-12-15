import type { Module } from './projet.ts';

export interface Echec {
  nom: string;
  /** Même mot que dans tdf : FAUX, CRASH, FUITE, COMPIL... */
  type: string;
  details: string[];
  /** Vrai quand c'est le fichier de tests de tdf qui ne compile pas, pas le code de l'étudiant. */
  fauteDuTesteur: boolean;
}

export interface Bilan {
  module: Module;
  ok: number;
  total: number;
  echecs: Echec[];
  /** Fonctions pas encore écrites. */
  absents: string[];
  /** Contrôles de rendu en échec : Makefile, README, prototypes... */
  rendu: string[];
  /** Faux tant que tdf n'a pas écrit sa ligne de fin. */
  termine: boolean;
  /** Vrai quand tdf a fini sans avoir pu lancer ses vrais tests. */
  incomplet: boolean;
}

type Ligne = string[];

const TYPES_LIBFT: Record<string, string> = {
  ko: 'FAUX',
  crash: 'CRASH',
  leak: 'FUITE',
  ub: 'UB',
  time: 'BOUCLE',
  build: 'COMPIL',
};

const TESTS_DE_TDF = /\/modules\/libft\/src\/tests\.c:\d+/;

function decouper(contenu: string): Ligne[] {
  // Une dernière ligne sans retour à la ligne est encore en cours d'écriture.
  return contenu
    .split('\n')
    .slice(0, -1)
    .map((ligne) => ligne.split('\t'));
}

function nombre(champ: string | undefined): number {
  return Number.parseInt(champ ?? '', 10) || 0;
}

function vide(module: Module): Bilan {
  return { module, ok: 0, total: 0, echecs: [], absents: [], rendu: [], termine: false, incomplet: false };
}

/** T nom état contrôles ms détails… · P nom état message · A état titre détail · END */
function lireLibft(lignes: Ligne[]): Bilan {
  const bilan = vide('libft');

  for (const [genre, a = '', b = '', c = '', , ...details] of lignes) {
    if (genre === 'T') {
      bilan.total++;
      if (b === 'ok' || b === 'warn') {
        bilan.ok++;
      } else if (b === 'skip') {
        bilan.absents.push(`ft_${a}`);
      } else {
        bilan.echecs.push({
          nom: `ft_${a}`,
          type: TYPES_LIBFT[b] ?? b.toUpperCase(),
          details,
          fauteDuTesteur: b === 'build' && details.some((detail) => TESTS_DE_TDF.test(detail)),
        });
      }
    } else if (genre === 'P' && (b === 'ko' || b === 'missing')) {
      bilan.rendu.push(`prototype de ft_${a} : ${c}`);
    } else if (genre === 'A' && a === 'ko') {
      bilan.rendu.push(b);
    } else if (genre === 'END') {
      bilan.termine = true;
    }
  }
  bilan.incomplet = bilan.termine && bilan.total === 0;
  return bilan;
}

/** C clé titre ok ko avertissements · K clé cause où nombre conseil · S état titre détail · T/E fin */
function lirePrintf(lignes: Ligne[]): Bilan {
  const bilan = vide('printf');
  const causes = new Map<string, string[]>();
  // Une catégorie peut être réécrite : la dernière ligne fait foi, comme dans tdf.
  const categories = new Map<string, { titre: string; ko: number }>();

  for (const [genre, a = '', b = '', c = '', d = ''] of lignes) {
    if (genre === 'K') {
      causes.set(a, [...(causes.get(a) ?? []), `${b.trim()} (${d} fois)`]);
    } else if (genre === 'C') {
      categories.set(a, { titre: b.replaceAll('\\\\', '\\'), ko: nombre(d) });
    } else if (genre === 'S' && a === 'KO') {
      bilan.rendu.push(c ? `${b} · ${c}` : b);
    } else if (genre === 'T' || genre === 'E') {
      bilan.termine = true;
    }
  }
  for (const [cle, { titre, ko }] of categories) {
    bilan.total++;
    if (ko === 0) {
      bilan.ok++;
    } else {
      bilan.echecs.push({ nom: titre, type: 'KO', details: causes.get(cle) ?? [], fauteDuTesteur: false });
    }
  }
  bilan.incomplet = bilan.termine && bilan.total === 0;
  return bilan;
}

/** S section · L état titre détail · X arrêt · F ok ko infos … chemin */
function lireSections(module: 'gnl' | 'push_swap', lignes: Ligne[]): Bilan {
  const bilan = vide(module);
  let sections = 0;
  let arret = false;

  for (const [genre, a = '', b = '', c = ''] of lignes) {
    if (genre === 'S') {
      sections++;
    } else if (genre === 'L' && a !== 'OK' && a !== 'NOTE' && a !== 'INFO') {
      bilan.echecs.push({ nom: b, type: a, details: c ? [c] : [], fauteDuTesteur: false });
    } else if (genre === 'X') {
      arret = true;
    } else if (genre === 'F') {
      bilan.ok = nombre(a);
      bilan.total = nombre(a) + nombre(b);
      bilan.termine = true;
    }
  }
  // gnl : sans aucun test exécuté, il ne reste que « Rendu » et « BUFFER_SIZE=0 ».
  bilan.incomplet = bilan.termine && !arret && module === 'gnl' && sections <= 2;
  return bilan;
}

export function lireBilan(module: Module, contenu: string): Bilan {
  const lignes = decouper(contenu);
  switch (module) {
    case 'libft':
      return lireLibft(lignes);
    case 'printf':
      return lirePrintf(lignes);
    case 'gnl':
    case 'push_swap':
      return lireSections(module, lignes);
  }
}

/** Chemin du projet testé, noté par gnl et push_swap sur leur ligne de fin. */
export function cheminTeste(contenu: string): string | undefined {
  return decouper(contenu)
    .find(([genre]) => genre === 'F')
    ?.at(-1);
}

export interface Comparaison {
  /** En échec maintenant, pas avant. */
  casses: string[];
  /** En échec avant, plus maintenant. */
  repares: string[];
}

export function comparer(avant: Bilan, apres: Bilan): Comparaison {
  const rates = (bilan: Bilan) => new Set([...bilan.echecs.map((echec) => echec.nom), ...bilan.absents]);
  const hier = rates(avant);
  const aujourdhui = rates(apres);
  return {
    casses: [...aujourdhui].filter((nom) => !hier.has(nom)),
    repares: [...hier].filter((nom) => !aujourdhui.has(nom)),
  };
}
