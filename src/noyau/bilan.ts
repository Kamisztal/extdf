import { lireFuite, type Fuite } from './fuites.ts';
import type { Module } from './projet.ts';

export type EtatDuTest = 'reussi' | 'echec' | 'absent' | 'non teste';

export interface Test {
  nom: string;
  etat: EtatDuTest;
  /** Pour un échec, le même mot que dans tdf : FAUX, CRASH, FUITE, COMPIL... */
  type: string;
  /** Messages de tdf, les plus utiles d'abord. */
  details: string[];
  /** Titre sous lequel tdf le range. */
  section: string;
  /** Vrai quand c'est le fichier de tests de tdf qui ne compile pas, pas le code de l'étudiant. */
  fauteDuTesteur: boolean;
  /** Libft : les malloc jamais libérés, quand le traceur de l'extension les a retrouvés. */
  fuites?: Fuite[];
}

/** Un contrôle de rendu fait par tdf : Makefile, README, prototypes... */
export interface Controle {
  titre: string;
  detail: string;
  etat: 'ok' | 'ko' | 'note';
}

export interface Bilan {
  module: Module;
  /** Tous les tests, dans l'ordre de tdf. */
  tests: Test[];
  ok: number;
  total: number;
  /** Contrôles de rendu. Pour gnl et push_swap, tdf les compte parmi les tests. */
  controles: Controle[];
  /** Faux tant que tdf n'a pas écrit sa ligne de fin. */
  termine: boolean;
  /** Vrai quand tdf a fini sans avoir pu lancer ses vrais tests. */
  incomplet: boolean;
}

export function echecs(bilan: Bilan): Test[] {
  return bilan.tests.filter((test) => test.etat === 'echec');
}

/** Contrôles de rendu en échec, en une ligne chacun. */
export function renduACorriger(bilan: Bilan): string[] {
  return bilan.controles.filter(({ etat }) => etat === 'ko').map(({ titre, detail }) => (detail ? `${titre} · ${detail}` : titre));
}

/** Fonctions pas encore écrites. */
export function absents(bilan: Bilan): string[] {
  return bilan.tests.filter((test) => test.etat === 'absent').map((test) => test.nom);
}

/** Faux quand seules quelques fonctions ont été testées. */
export function toutTeste(bilan: Bilan): boolean {
  return !bilan.incomplet && bilan.tests.every((test) => test.etat !== 'non teste');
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

/** tdf donne des centaines d'exemples par catégorie de printf : quelques-uns suffisent. */
const MAX_EXEMPLES = 5;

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
  return { module, tests: [], ok: 0, total: 0, controles: [], termine: false, incomplet: false };
}

/** ok, ko, warn dans la Libft ; OK, KO, ~~ dans printf. */
function etatDuControle(mot: string): Controle['etat'] {
  return mot.toLowerCase() === 'ok' ? 'ok' : mot.toLowerCase() === 'ko' ? 'ko' : 'note';
}

function compter(bilan: Bilan): void {
  bilan.ok = bilan.tests.filter((test) => test.etat === 'reussi').length;
  bilan.total = bilan.tests.length;
}

/** T nom état contrôles ms détails… · P nom état message · A état titre détail · M (traceur) · END */
function lireLibft(lignes: Ligne[]): Bilan {
  const bilan = vide('libft');

  for (const [genre, a = '', b = '', c = '', d = '', ...details] of lignes) {
    if (genre === 'T') {
      const test: Test = { nom: `ft_${a}`, etat: 'reussi', type: '', details, section: '', fauteDuTesteur: false };
      if (b === 'skip') {
        // « non sélectionnée » : la fonction existe peut-être, mais on n'a lancé que quelques tests.
        test.etat = details[0] === 'non sélectionnée' ? 'non teste' : 'absent';
        test.details = [];
      } else if (b !== 'ok' && b !== 'warn') {
        test.etat = 'echec';
        test.type = TYPES_LIBFT[b] ?? b.toUpperCase();
        test.fauteDuTesteur = b === 'build' && details.some((detail) => TESTS_DE_TDF.test(detail));
      }
      bilan.tests.push(test);
    } else if (genre === 'P' && (b === 'ko' || b === 'missing')) {
      bilan.controles.push({ titre: `prototype de ft_${a}`, detail: c, etat: 'ko' });
    } else if (genre === 'A') {
      bilan.controles.push({ titre: b, detail: c, etat: etatDuControle(a) });
    } else if (genre === 'M') {
      const fuite = lireFuite([b, c, d, ...details]);
      const test = bilan.tests.find(({ nom }) => nom === `ft_${a}`);
      if (fuite && test) {
        test.fuites = [...(test.fuites ?? []), fuite];
      }
    } else if (genre === 'END') {
      bilan.termine = true;
    }
  }
  compter(bilan);
  bilan.incomplet = bilan.termine && bilan.total === 0;
  return bilan;
}

/** tdf écrit « \\n » puis dix espaces entre deux lignes d'un même message : on remet de vraies lignes. */
function exemple(appel: string, texte: string): string {
  const lignes = texte.split(/\\n(?= {10}|$)/).map((ligne) => ligne.trim()).filter(Boolean);
  return [appel, ...lignes].join('\n');
}

/**
 * C clé titre ok ko avertissements · K clé cause où nombre conseil · R clé état où appel message ·
 * S état titre détail · T/E fin
 */
function lirePrintf(lignes: Ligne[]): Bilan {
  const bilan = vide('printf');
  const exemples = new Map<string, string[]>();
  const causes = new Map<string, string[]>();
  // Une catégorie peut être réécrite : la dernière ligne fait foi, comme dans tdf.
  const categories = new Map<string, { titre: string; ko: number }>();
  const ajouter = (ou: Map<string, string[]>, cle: string, texte: string) => ou.set(cle, [...(ou.get(cle) ?? []), texte]);

  for (const [genre, a = '', b = '', c = '', d = '', e = ''] of lignes) {
    if (genre === 'K') {
      ajouter(causes, a, `${b.trim()}${c ? ` ${c}` : ''} (${d} fois)`);
    } else if (genre === 'R' && b === 'KO') {
      ajouter(exemples, a, exemple(d, e));
    } else if (genre === 'C') {
      // La graine change à chaque lancement : sans elle, le test garde le même nom d'une fois sur l'autre.
      categories.set(a, { titre: b.replaceAll('\\\\', '\\').replace(/, graine \d+/, ''), ko: nombre(d) });
    } else if (genre === 'S') {
      bilan.controles.push({ titre: b, detail: c, etat: etatDuControle(a) });
    } else if (genre === 'T' || genre === 'E') {
      bilan.termine = true;
    }
  }
  for (const [cle, { titre, ko }] of categories) {
    bilan.tests.push({
      nom: titre,
      etat: ko === 0 ? 'reussi' : 'echec',
      type: ko === 0 ? '' : 'KO',
      details: ko === 0 ? [] : [...(causes.get(cle) ?? []), ...(exemples.get(cle) ?? []).slice(0, MAX_EXEMPLES)],
      section: '',
      fauteDuTesteur: false,
    });
  }
  compter(bilan);
  bilan.incomplet = bilan.termine && bilan.total === 0;
  return bilan;
}

/** S section · L état titre détail · X arrêt · F ok ko infos … chemin */
function lireSections(module: 'gnl' | 'push_swap', lignes: Ligne[]): Bilan {
  const bilan = vide(module);
  let sections = 0;
  let section = '';
  let arret = false;

  for (const [genre, a = '', b = '', c = ''] of lignes) {
    if (genre === 'S') {
      sections++;
      section = a;
    } else if (genre === 'L' && a !== 'NOTE' && a !== 'INFO') {
      const reussi = a === 'OK';
      bilan.tests.push({
        nom: b,
        etat: reussi ? 'reussi' : 'echec',
        type: reussi ? '' : a,
        details: c ? [c] : [],
        section,
        fauteDuTesteur: false,
      });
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
  const rates = (bilan: Bilan) =>
    new Set(bilan.tests.filter(({ etat }) => etat === 'echec' || etat === 'absent').map(({ nom }) => nom));
  const inconnus = (bilan: Bilan) =>
    new Set(bilan.tests.filter(({ etat }) => etat === 'non teste').map(({ nom }) => nom));
  const hier = rates(avant);
  const aujourdhui = rates(apres);
  const jamaisTestes = inconnus(avant);
  const plusTestes = inconnus(apres);
  return {
    casses: [...aujourdhui].filter((nom) => !hier.has(nom) && !jamaisTestes.has(nom)),
    repares: [...hier].filter((nom) => !aujourdhui.has(nom) && !plusTestes.has(nom)),
  };
}

/**
 * Ce qui passait et ne passe plus : de quoi alerter l'étudiant sans crier au loup.
 * gnl et push_swap mettent des nombres tirés au hasard dans leurs titres, donc un titre
 * nouveau ne suffit pas : il faut aussi que le score ait baissé.
 */
export function regressions(avant: Bilan, apres: Bilan): string[] {
  if (avant.incomplet || apres.incomplet) {
    return [];
  }
  const { casses } = comparer(avant, apres);
  return apres.module === 'libft' || apres.module === 'printf' || apres.ok < avant.ok ? casses : [];
}
