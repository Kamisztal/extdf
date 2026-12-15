/**
 * tdf sait tester quelques fonctions de la Libft seulement : il marque alors toutes les autres
 * « non sélectionnée ». Pour garder un score sur 43, on reprend leur résultat précédent.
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

export function fusionner(precedent: string, partiel: string, date: Date): string {
  const anciens = lignesPar(precedent, 'T');
  const dates = lignesPar(precedent, 'V');
  const lignes: string[] = [];

  for (const ligne of partiel.split('\n')) {
    const laissee = NON_SELECTIONNEE.exec(ligne)?.[1];
    const nom = ligne.split('\t')[1] ?? '';
    if (laissee) {
      lignes.push(anciens.get(laissee) ?? ligne);
    } else {
      if (ligne.startsWith('T\t')) {
        dates.set(nom, `V\t${nom}\t${date.getTime()}`);
      } else if (ligne === 'END') {
        lignes.push(...dates.values());
      }
      lignes.push(ligne);
    }
  }
  return lignes.join('\n');
}

/** Fonctions retestées seules depuis le dernier test complet. */
export function retestees(contenu: string): Map<string, Date> {
  return new Map(
    [...lignesPar(contenu, 'V')].map(([nom, ligne]) => [`ft_${nom}`, new Date(Number(ligne.split('\t')[2]))]),
  );
}
