import type { Bilan, Test } from './bilan.ts';
import type { Position } from './details.ts';

/** Un appel dans le code de l'étudiant. */
export interface Appel extends Position {
  fonction: string;
}

/** Des blocs jamais libérés, tous réservés au même endroit. */
export interface Fuite {
  octets: number;
  nombre: number;
  /** Premier test qui la montre, par exemple « itoa(-42) ». */
  cas: string;
  /** Du malloc vers la fonction testée. */
  appels: Appel[];
}

/**
 * Une ligne du traceur : octets, nombre, cas, puis un « fichier:ligne:fonction » par appel.
 * L'extension les range dans sa copie du résultat de tdf, sous la forme M <nom> <cette ligne>.
 */
export function lireFuite(champs: string[]): Fuite | undefined {
  const [octets, nombre, cas = '', ...lieux] = champs;
  const appels = lieux.flatMap((lieu) => {
    const [, fichier = '', ligne, fonction = ''] = /^([\w.-]+):(\d+)(?::\d+)?:_?(\w+)$/.exec(lieu) ?? [];
    return fichier ? [{ fichier, ligne: Number(ligne), fonction }] : [];
  });
  return appels.length > 0 ? { octets: Number(octets), nombre: Number(nombre), cas, appels } : undefined;
}

/**
 * La ligne à corriger. Quand ft_split perd un bloc réservé par ft_substr, la faute est à la ligne
 * de ft_split.c qui appelle ft_substr, pas au malloc de ft_substr.
 */
export function responsable({ appels }: Fuite, fonctionTestee: string): Appel {
  return appels.find(({ fichier }) => fichier === `${fonctionTestee}.c`) ?? appels[0]!;
}

function pluriel(nombre: number, mot: string): string {
  return `${nombre.toLocaleString('fr-FR')} ${mot}${nombre > 1 ? 's' : ''}`;
}

export function decrire({ octets, nombre, cas }: Fuite): string {
  const blocs = `${pluriel(nombre, 'bloc')} jamais libéré${nombre > 1 ? 's' : ''}, ${pluriel(octets, 'octet')} en tout`;
  return cas ? `${blocs}, par exemple pendant ${cas}` : blocs;
}

export interface LieuDuPlantage extends Position {
  /** « plante ici », « bloc réservé ici »... */
  role: string;
}

const ROLES: Record<string, string> = { à: 'plante ici', 'alloué à': 'bloc réservé ici', 'libéré à': 'bloc libéré ici' };

/** Les endroits qu'ASan donne pour un plantage : « alloué à ft_split.c:30 (ft_split) ». */
export function lieuxDuPlantage({ type, details }: { type: string; details: string[] }): LieuDuPlantage[] {
  return type !== 'CRASH' ? [] : details.flatMap((detail) => {
    const [, role = '', fichier = '', ligne] = /^(à|alloué à|libéré à) ([\w.-]+\.[ch]):(\d+)/.exec(detail) ?? [];
    return fichier ? [{ role: ROLES[role]!, fichier, ligne: Number(ligne) }] : [];
  });
}

/**
 * Vrai si tdf a vraiment pu chercher les fuites. Sinon, ne rien voir ne prouve rien :
 * printf et gnl ont besoin de LeakSanitizer, absent sur Mac, et push_swap de valgrind.
 */
export function fuitesVerifiees({ module, tests, incomplet }: Bilan, surMac: boolean): boolean {
  if (incomplet) {
    return false;
  }
  switch (module) {
    case 'libft':
      return true;
    case 'printf':
    case 'gnl':
      return !surMac;
    case 'push_swap':
      return tests.some(({ section }) => SECTION_MEMOIRE.test(section));
  }
}

const SECTION_MEMOIRE = /^(mémoire|memory)/i;
const MOTS_DE_LA_MEMOIRE = /fuite|leak|AddressSanitizer|LeakSanitizer|valgrind|accès mémoire|invalid memory|segfault/i;

/** Vrai si l'échec de ce test vient de la mémoire : fuite, plantage, accès interdit. */
export function toucheLaMemoire({ etat, type, section, details }: Test): boolean {
  return etat === 'echec' && (['FUITE', 'CRASH'].includes(type) || SECTION_MEMOIRE.test(section) || MOTS_DE_LA_MEMOIRE.test(details.join('\n')));
}
