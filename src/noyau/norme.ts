export interface ErreurDeNorme {
  /** Nom officiel, par exemple SPC_BFR_OPERATOR. */
  code: string;
  texte: string;
  /** À partir de 1. */
  ligne: number;
  /** À partir de 1, en comptant les tabulations comme la norminette : jusqu'au multiple de 4 suivant. */
  colonne: number;
  simpleRemarque: boolean;
}

export interface FichierVerifie {
  chemin: string;
  erreurs: ErreurDeNorme[];
}

interface Rapport {
  files: {
    path: string;
    errors: {
      name: string;
      text: string;
      level: string;
      highlights: { lineno: number; column: number }[];
    }[];
  }[];
}

/** Sortie de `norminette -f json`. */
export function lireRapport(json: string): FichierVerifie[] {
  return (JSON.parse(json) as Rapport).files.map(({ path, errors }) => ({
    chemin: path,
    erreurs: errors.map(({ name, text, level, highlights }) => ({
      code: name,
      texte: text,
      ligne: highlights[0]?.lineno ?? 1,
      colonne: highlights[0]?.column ?? 1,
      simpleRemarque: level === 'Notice',
    })),
  }));
}

const TABULATION = 4;

/** Passe d'une colonne de la norminette à l'indice du caractère dans la ligne. */
export function indiceDeColonne(ligne: string, colonne: number): number {
  let affichee = 1;
  let indice = 0;
  while (indice < ligne.length && affichee < colonne) {
    affichee += ligne[indice] === '\t' ? TABULATION - ((affichee - 1) % TABULATION) : 1;
    indice++;
  }
  return indice;
}

/** Début et fin de ce qu'il faut souligner : le mot, les espaces ou le signe à cette colonne. */
export function aSouligner(ligne: string, colonne: number): [debut: number, fin: number] {
  const debut = indiceDeColonne(ligne, colonne);
  const morceau = /^(?:\w+|\s+|.)/.exec(ligne.slice(debut))?.[0] ?? '';
  return [debut, debut + Math.max(1, morceau.length)];
}
