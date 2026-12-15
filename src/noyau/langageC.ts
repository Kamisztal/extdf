/** Lecture rapide de code C, sans compilateur. */

/**
 * Le même texte, avec des espaces à la place des commentaires et du contenu des chaînes.
 * Les positions ne bougent pas : une ligne et une colonne trouvées ici sont valables dans l'original.
 */
export function nettoyer(source: string): string {
  return source.replace(
    /\/\*[\s\S]*?(?:\*\/|$)|\/\/.*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g,
    (morceau) => (morceau.startsWith('/') ? blanchir(morceau) : `${morceau[0]}${blanchir(morceau.slice(1, -1))}${morceau[0]}`),
  );
}

function blanchir(texte: string): string {
  return texte.replace(/[^\n]/g, ' ');
}

export interface Endroit {
  /** À partir de 0. */
  ligne: number;
  /** Premier et dernier caractère (exclu) dans la ligne. */
  debut: number;
  fin: number;
}

export function endroitDe(source: string, indice: number, longueur: number): Endroit {
  const avant = source.slice(0, indice);
  const debut = indice - (avant.lastIndexOf('\n') + 1);
  return { ligne: avant.split('\n').length - 1, debut, fin: debut + longueur };
}

export interface Appel extends Endroit {
  nom: string;
}

interface Fonctions {
  appels: Appel[];
  /** Fonctions déclarées ou écrites dans ce texte. */
  declarees: Set<string>;
}

/** Sépare les appels des déclarations. Attend un texte déjà passé par `nettoyer`. */
export function trouverFonctions(propre: string): Fonctions {
  const appels: Appel[] = [];
  const declarees = new Set<string>();
  // Le préprocesseur ne déclare et n'appelle rien par lui-même.
  const code = propre.replace(/^[ \t]*#.*(?:\\\n.*)*/gm, blanchir);
  let profondeur = 0;

  for (const trouve of code.matchAll(/[{}]|\b([a-zA-Z_]\w*)\s*\(/g)) {
    const nom = trouve[1];
    if (!nom) {
      profondeur += trouve[0] === '{' ? 1 : -1;
    } else if (profondeur > 0) {
      // En C, on n'appelle une fonction que dans le corps d'une autre.
      appels.push({ nom, ...endroitDe(propre, trouve.index, nom.length) });
    } else {
      declarees.add(nom);
    }
  }
  return { appels, declarees };
}
