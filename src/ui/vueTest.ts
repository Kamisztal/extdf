import type { Test } from '../noyau/bilan.ts';
import { decrire, responsable } from '../noyau/fuites.ts';
import { comparatif, type Comparatif } from '../noyau/details.ts';

/** Textes d'un test, sans dépendance à VS Code. */

export const PAS_TESTABLE = 'les tests de tdf ne compilent pas sur cette machine, ton code n\'y est pour rien';

export interface MessageDuTest {
  texte: string;
  comparatif?: Comparatif;
}

/** « ft_atoi.c:34:18: runtime error: signed… » devient « UB ligne 34 : signed… ». */
function titrer(type: string, detail: string): string {
  const [debut = '', ligne] = /^[\w.-]+\.[ch]:(\d+)(?::\d+)?: (?:runtime |fatal )?error: /.exec(detail) ?? [];
  return ligne ? `${type} ligne ${ligne} : ${detail.slice(debut.length)}` : `${type} : ${detail}`;
}

/** Un message par comparaison attendu / obtenu, et un seul pour tout le reste. */
export function messages(test: Test): MessageDuTest[] {
  const compares: MessageDuTest[] = [];
  const reste: string[] = [];

  const fuites = (test.fuites ?? []).map((fuite) => {
    const { fichier, ligne } = responsable(fuite, test.nom);
    return `${fichier}:${ligne} : ${decrire(fuite)}`;
  });
  // Pour une fuite, la ligne du malloc en dit plus que le compte d'octets de tdf.
  for (const detail of test.type === 'FUITE' ? [...fuites, ...test.details] : [...test.details, ...fuites]) {
    const trouve = comparatif(detail);
    if (trouve) {
      compares.push({ texte: detail, comparatif: trouve });
    } else {
      reste.push(detail);
    }
  }
  if (reste.length === 0 && compares.length > 0) {
    return compares;
  }
  // VS Code n'affiche que la première ligne à côté du code : elle doit dire l'essentiel.
  const [premier, ...suite] = reste;
  const titre = premier ? titrer(test.type, premier) : test.type;
  return [{ texte: [titre, ...suite].join('\n') }, ...compares];
}

/** Ce qui s'affiche au-dessus de la fonction. */
export function libelle(test: Test | undefined, { modifie, enChantier }: { modifie: boolean; enChantier: boolean }): string {
  const suffixe = modifie ? ' · modifié depuis' : '';
  switch (test?.etat) {
    case 'reussi':
      return `✅ OK${suffixe}`;
    case 'echec':
      if (test.fauteDuTesteur) {
        return '⚠️ Pas testable ici';
      }
      return enChantier ? `🚧 En chantier${suffixe}` : `❌ ${test.type}${suffixe}`;
    default:
      return '🃏 Pas encore testé';
  }
}
