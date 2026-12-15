import { endroitDe, nettoyer, type Endroit } from './langageC.ts';

export interface Prototype extends Endroit {
  nom: string;
  /** Tel qu'il est écrit, sur une ligne. */
  texte: string;
  /** Vrai quand un corps suit : c'est la fonction elle-même. */
  definition: boolean;
}

/** Tous les prototypes et toutes les définitions d'un fichier. */
export function lirePrototypes(source: string): Prototype[] {
  const propre = nettoyer(source);
  const trouves: Prototype[] = [];
  let profondeur = 0;
  let debut = 0;
  let parentheses = 0;

  const ranger = (fin: number, definition: boolean) => {
    const brut = propre.slice(debut, fin).replace(/^[ \t]*#.*(?:\\\n.*)*/gm, (ligne) => ' '.repeat(ligne.length));
    const nom = /\b([a-zA-Z_]\w*)\s*\(/.exec(brut);
    if (nom && !/^\s*typedef\b/.test(brut) && !/=/.test(brut)) {
      trouves.push({ nom: nom[1]!, texte: compacter(brut), definition, ...endroitDe(propre, debut + nom.index, nom[1]!.length) });
    }
  };
  for (let i = 0; i < propre.length; i++) {
    const signe = propre[i];
    if (signe === '(') {
      parentheses++;
    } else if (signe === ')') {
      parentheses--;
    } else if (signe === '{') {
      if (profondeur === 0) {
        ranger(i, true);
      }
      profondeur++;
    } else if (signe === '}') {
      profondeur--;
      debut = i + 1;
    } else if (signe === ';' && profondeur === 0 && parentheses === 0) {
      ranger(i, false);
      debut = i + 1;
    }
  }
  return trouves;
}

function compacter(texte: string): string {
  return texte
    .replace(/\s+/g, ' ')
    .replace(/\* +/g, '*')
    .replace(/\( +/g, '(')
    .replace(/ +([),])/g, '$1')
    .trim();
}

/** Découpe « int a, void (*f)(int, int) » sans se tromper de virgule. */
function parametres(texte: string): string[] {
  const morceaux = [''];
  let profondeur = 0;
  for (const signe of texte) {
    if (signe === ',' && profondeur === 0) {
      morceaux.push('');
      continue;
    }
    profondeur += signe === '(' ? 1 : signe === ')' ? -1 : 0;
    morceaux[morceaux.length - 1] += signe;
  }
  return morceaux.map((morceau) => morceau.trim());
}

const MOTS_DE_TYPE = new Set(['void', 'char', 'short', 'int', 'long', 'float', 'double', 'signed', 'unsigned', 'const', 'restrict', 'struct']);

/** Le type seul, sans nom de paramètre : « char const *s1 » et « const char *src » donnent « char const * ». */
function type(texte: string): string {
  const pointeur = /^(.*?)\(\s*\*\s*\w*\s*\)\s*\((.*)\)$/.exec(texte);
  if (pointeur) {
    return `${type(pointeur[1]!)}(*)(${parametres(pointeur[2]!).map(type).join(',')})`;
  }
  const tableau = texte.replace(/\[[^\]]*\]/g, '');
  const [base = '', ...etoiles] = tableau.replace(/\*/g, '|*').split('|');
  const mots = base.trim().split(/\s+/).filter(Boolean);
  const suite = etoiles.map((etoile) => (/\bconst\b/.test(etoile) ? '*const' : '*')).join('') + (tableau === texte ? '' : '*');
  // Sans étoile, le nom du paramètre est le dernier mot : « size_t n », mais pas « unsigned int ».
  if (etoiles.length === 0 && mots.length > 1 && !MOTS_DE_TYPE.has(mots.at(-1)!)) {
    mots.pop();
  }
  return mots.sort().join(' ') + suite;
}

/** Ce qui doit être identique entre deux prototypes : les types, pas les noms des paramètres. */
export function signature(prototype: string): string {
  const propre = compacter(prototype).replace(/;$/, '');
  const trouve = /^(.*?)\b(\w+)\s*\((.*)\)$/.exec(propre);
  if (!trouve) {
    return propre;
  }
  const [, retour = '', , arguments_ = ''] = trouve;
  // Le retour n'a pas de nom à retirer : on lui en donne un.
  return `${type(`${retour.replace(/\bextern\b/, '')} x`.replace(/(\*) x$/, '$1'))}(${parametres(arguments_).map(type).join(',')})`;
}

export interface PrototypeFaux extends Endroit {
  nom: string;
  message: string;
}

/** Compare ce fichier au sujet. `attendus` : nom → prototype du sujet. */
export function prototypesFaux(source: string, attendus: ReadonlyMap<string, string>): PrototypeFaux[] {
  return lirePrototypes(source).flatMap(({ nom, texte, ligne, debut, fin }) => {
    const endroit = { ligne, debut, fin };
    const attendu = attendus.get(nom);
    if (!attendu) {
      return [];
    }
    if (/\brestrict\b/.test(texte)) {
      return [{ nom, message: `${nom} : le sujet interdit « restrict »`, ...endroit }];
    }
    if (signature(texte) === signature(attendu)) {
      return [];
    }
    return [{ nom, message: `${nom} : le prototype n'est pas celui du sujet\nattendu : ${attendu}\ntrouvé : ${texte};`, ...endroit }];
  });
}
