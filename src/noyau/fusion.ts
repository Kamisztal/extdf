/**
 * tdf sait tester quelques fonctions de la Libft seulement : il marque alors toutes les autres
 * « non sélectionnée ». Pour garder un score sur 43, on reprend leur résultat précédent.
 *
 * Les contrôles de rendu (lignes A), que tdf ne refait pas dans ce cas, et les fuites localisées
 * (lignes M) des autres fonctions sont repris aussi.
 *
 * Chaque fonction retestée est datée par une ligne à nous, que tdf n'écrit jamais :
 * V <nom> <millisecondes>
 */
const NON_SELECTIONNEE = /^T\t([^\t]+)\tskip\t.*\tnon sélectionnée$/;

function lignesPar(contenu: string, genre: string): Map<string, string> {
  return new Map(
    contenu
      .split('\n')
      .filter((ligne) => ligne.startsWith(`${genre}\t`))
      .map((ligne) => [ligne.split('\t')[1] ?? '', ligne]),
  );
}

/** Lignes d'un genre, sauf celles des fonctions retestées. */
function reprendre(contenu: string, genre: string, refaites = new Set<string>()): string[] {
  return contenu.split('\n').filter((ligne) => ligne.startsWith(`${genre}\t`) && !refaites.has(ligne.split('\t')[1] ?? ''));
}

const NORMINETTE = /^A\t\w+\tnorminette\b/;

/**
 * Les contrôles du rendu à garder après avoir retesté quelques fonctions : tdf n'a refait que la norminette.
 * Si l'un d'eux accusait une de ces fonctions, il n'est plus sûr, et les suivants en dépendent : on oublie tout.
 */
function auditAGarder(precedent: string, partiel: string, refaites: ReadonlySet<string>): string[] {
  const nouveau = reprendre(partiel, 'A');
  if (nouveau.some((ligne) => !NORMINETTE.test(ligne))) {
    return [];
  }
  const ancien = reprendre(precedent, 'A').filter((ligne) => nouveau.length === 0 || !NORMINETTE.test(ligne));
  const accuse = (ligne: string) => ligne.startsWith('A\tko\t') && [...refaites].some((nom) => ligne.includes(`ft_${nom}.c`));
  return ancien.some(accuse) ? [] : ancien;
}

export function fusionner(precedent: string, partiel: string, date: Date): string {
  const anciens = lignesPar(precedent, 'T');
  const dates = lignesPar(precedent, 'V');
  const lignes: string[] = [];
  const refaites = new Set<string>();

  for (const ligne of partiel.split('\n')) {
    const laissee = NON_SELECTIONNEE.exec(ligne)?.[1];
    const nom = ligne.split('\t')[1] ?? '';
    if (laissee) {
      lignes.push(anciens.get(laissee) ?? ligne);
    } else {
      if (ligne.startsWith('T\t')) {
        refaites.add(nom);
        dates.set(nom, `V\t${nom}\t${date.getTime()}`);
      } else if (ligne === 'END') {
        lignes.push(...auditAGarder(precedent, partiel, refaites), ...reprendre(precedent, 'M', refaites), ...dates.values());
      }
      lignes.push(ligne);
    }
  }
  return lignes.join('\n');
}

/** Fonctions de la Libft qui ont réussi leurs tests, dans ce résultat ou un jour d'avant (lignes O). */
export function dejaReussies(contenu: string): Set<string> {
  const maintenant = [...lignesPar(contenu, 'T')].filter(([, ligne]) => /^T\t[^\t]+\t(ok|warn)\t/.test(ligne)).map(([nom]) => nom);
  return new Set([...lignesPar(contenu, 'O').keys(), ...maintenant].map((nom) => `ft_${nom}`));
}

/**
 * Recopie dans `contenu` la liste des fonctions qui ont déjà réussi, une par ligne à nous : O <nom>.
 * Sans elle, on ne saurait plus distinguer une fonction cassée d'une fonction jamais finie.
 */
export function retenirLesReussites(precedent: string, contenu: string): string {
  const noms = new Set([...dejaReussies(precedent), ...dejaReussies(contenu)].map((nom) => nom.replace(/^ft_/, '')));
  const lignes = contenu.split('\n').filter((ligne) => !ligne.startsWith('O\t'));
  const fin = lignes.lastIndexOf('END');
  lignes.splice(fin < 0 ? lignes.length : fin, 0, ...[...noms].sort().map((nom) => `O\t${nom}`));
  return lignes.join('\n');
}

/** Fonctions retestées seules depuis le dernier test complet. */
export function retestees(contenu: string): Map<string, Date> {
  return new Map(
    [...lignesPar(contenu, 'V')].map(([nom, ligne]) => [`ft_${nom}`, new Date(Number(ligne.split('\t')[2]))]),
  );
}
