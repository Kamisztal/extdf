import type * as vscode from 'vscode';
import type { Pret, Rubrique } from '../noyau/pret.ts';
import { Arbre, type Noeud } from './arbre.ts';

const ICONES: Record<Rubrique['etat'], { icone: string; couleur?: string }> = {
  ok: { icone: 'pass', couleur: 'tdf.reussi' },
  ko: { icone: 'error', couleur: 'tdf.echec' },
  note: { icone: 'info', couleur: 'tdf.accent' },
  inconnu: { icone: 'circle-outline' },
};

function enTete({ verdict, aCorriger, fuitesVerifiees }: Pret): string {
  switch (verdict) {
    case 'pret':
      return fuitesVerifiees ? '✅ Prêt à rendre.' : '✅ Tout est bon ici, mais cherche encore les fuites sur un poste de l\'école.';
    case 'a corriger':
      return `❌ Pas encore : ${aCorriger} ${aCorriger > 1 ? 'points' : 'point'} à corriger.`;
    case 'a verifier':
      return '🃏 Rien à corriger pour l\'instant, mais tout n\'est pas vérifié. Clique sur ▷.';
  }
}

/** Le panneau « Prêt à rendre ? ». */
export class PanneauPret implements vscode.Disposable {
  private readonly arbre = new Arbre('tdf.pret');

  afficher(pret: Pret | undefined): void {
    if (!pret) {
      this.arbre.afficher([]);
      return;
    }
    const { aCorriger } = pret;
    this.arbre.afficher(
      pret.rubriques.map(({ titre, resume, etat, constats, commande }): Noeud => ({
        titre,
        commande,
        detail: resume,
        ...ICONES[etat],
        ouvert: etat === 'ko',
        enfants: constats.map((constat): Noeud => ({
          titre: constat.titre,
          detail: constat.detail,
          lieu: constat.lieu,
          ...ICONES[constat.etat],
        })),
      })),
      {
        message: enTete(pret),
        pastille: aCorriger > 0 && pret.toutEcrit ? { value: aCorriger, tooltip: `${aCorriger} à corriger avant de rendre` } : undefined,
      },
    );
  }

  dispose(): void {
    this.arbre.dispose();
  }
}
