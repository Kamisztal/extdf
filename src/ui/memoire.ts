import type * as vscode from 'vscode';
import type { Bilan, Test } from '../noyau/bilan.ts';
import { decrire, fuitesVerifiees, lieuxDuPlantage, responsable, toucheLaMemoire } from '../noyau/fuites.ts';
import { Arbre, type Noeud } from './arbre.ts';
import type { Vue } from './vue.ts';

/** Ce que le panneau peut affirmer. « Aucune fuite » seulement si elles ont été cherchées. */
function enTete({ perime }: Vue, bilan: Bilan, desErreurs: boolean): string | undefined {
  if (!fuitesVerifiees(bilan, process.platform === 'darwin')) {
    return '⚠️ Les fuites de ce projet n\'ont pas été vérifiées : tdf n\'a pas l\'outil qu\'il faut sur cette machine. Reteste sur un poste de l\'école.';
  }
  if (desErreurs) {
    return undefined;
  }
  return perime ? '🃏 Rien au dernier test, mais ton code a changé depuis.' : '✅ Aucune fuite, aucune erreur mémoire.';
}

/** Le panneau des fuites et des erreurs mémoire, fonction par fonction. */
export class PanneauMemoire implements vscode.Disposable {
  private readonly arbre = new Arbre('tdf.memoire');

  afficher(vue: Vue | undefined): void {
    const noeuds = (vue?.bilan?.tests ?? []).flatMap((test) => (vue ? this.fonction(vue, test) : []));
    const message = vue?.bilan && enTete(vue, vue.bilan, noeuds.length > 0);
    this.arbre.afficher(noeuds, { message });
  }

  dispose(): void {
    this.arbre.dispose();
  }

  private fonction(vue: Vue, test: Test): Noeud[] {
    const fuites = (test.fuites ?? []).map((fuite): Noeud => {
      const coupable = responsable(fuite, test.nom);
      const [malloc] = fuite.appels;
      return {
        titre: `${coupable.fichier} ligne ${coupable.ligne}`,
        detail: decrire(fuite),
        infobulle: [
          decrire(fuite),
          ...(malloc && malloc !== coupable ? [`malloc dans ${malloc.fonction}, ${malloc.fichier} ligne ${malloc.ligne}`] : []),
        ].join('\n'),
        icone: 'debug-breakpoint-log-unverified',
        couleur: 'tdf.echec',
        lieu: vue.lieu(coupable, test.nom),
      };
    });
    const plantage = lieuxDuPlantage(test).map(({ role, fichier, ligne }): Noeud => ({
      titre: `${fichier} ligne ${ligne}`,
      detail: role,
      icone: 'debug-stackframe-dot',
      lieu: vue.lieu({ fichier, ligne }, test.nom),
    }));
    if (fuites.length === 0 && plantage.length === 0 && !toucheLaMemoire(test)) {
      return [];
    }
    return [{
      titre: test.nom,
      detail: fuites.length > 0 ? 'fuite' : test.details[0],
      infobulle: test.details.join('\n'),
      icone: 'warning',
      couleur: 'tdf.echec',
      ouvert: true,
      lieu: vue.endroit(test) ?? vue.definitions.get(test.nom),
      enfants: [...fuites, ...plantage],
    }];
  }
}
