/** Ce que le visualiseur de push_swap a besoin de savoir, sans VS Code. */

export const STRATEGIES = ['', '--simple', '--medium', '--complex', '--adaptive'] as const;
export type Strategie = (typeof STRATEGIES)[number];

const OPERATIONS = new Set(['sa', 'sb', 'ss', 'pa', 'pb', 'ra', 'rb', 'rr', 'rra', 'rrb', 'rrr']);

/** Paliers de tdf (modules/push_swap/run.sh), pour 100 et 500 nombres : excellent, bien, passe. */
const PALIERS: Record<number, [number, number, number]> = {
  100: [700, 1500, 2000],
  500: [5500, 8000, 12000],
};

/** Le palier de tdf pour ce nombre de coups, ou undefined quand le sujet ne fixe rien. */
export function palier(taille: number, coups: number): string | undefined {
  const seuils = PALIERS[taille];
  if (!seuils) {
    return undefined;
  }
  const rang = seuils.findIndex((seuil) => coups < seuil);
  return rang < 0 ? `trop : il en faut moins de ${seuils[2]}` : `${['excellent', 'bien', 'passe'][rang]} (moins de ${seuils[rang]})`;
}

/** Nombres différents de 1 à `taille`, mélangés. */
export function melanger(taille: number, hasard: () => number = Math.random): number[] {
  const nombres = Array.from({ length: taille }, (_, i) => i + 1);
  for (let i = taille - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [nombres[i], nombres[j]] = [nombres[j]!, nombres[i]!];
  }
  return nombres;
}

const MAX_NOMBRES = 1000;

/** « 3 1 -2 » devient [3, 1, -2]. undefined si ce n'est pas une liste d'entiers différents. */
export function lireNombres(texte: string): number[] | undefined {
  const mots = texte.split(/[\s,;"]+/).filter(Boolean);
  const nombres = mots.map(Number);
  const bons = mots.every((mot) => /^[+-]?\d+$/.test(mot)) && nombres.every((nombre) => nombre >= -(2 ** 31) && nombre < 2 ** 31);
  return bons && nombres.length > 0 && nombres.length <= MAX_NOMBRES && new Set(nombres).size === nombres.length ? nombres : undefined;
}

/** Les coups écrits par push_swap, et la première ligne qui n'en est pas un. */
export function lireCoups(sortie: string): { coups: string[]; intrus?: string } {
  const lignes = sortie.split('\n');
  if (lignes.at(-1) === '') {
    lignes.pop();
  }
  const rang = lignes.findIndex((ligne) => !OPERATIONS.has(ligne));
  return rang < 0 ? { coups: lignes } : { coups: lignes.slice(0, rang), intrus: lignes[rang] };
}
