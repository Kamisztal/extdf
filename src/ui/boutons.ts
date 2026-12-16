import { basename } from 'node:path';
import * as vscode from 'vscode';
import { ligneDeDefinition } from '../noyau/code.ts';
import { FONCTIONS_LIBFT } from '../noyau/libft.ts';
import { estDans, type Module } from '../noyau/projet.ts';
import { estActif } from '../reglages.ts';
import { cheminReel } from './chemins.ts';
import type { Vue } from './vue.ts';
import { libelle, messages, PAS_TESTABLE } from './vueTest.ts';

/** Hors Libft, tdf teste le projet entier : le bouton est sur la fonction principale. */
const PRINCIPALE: Record<Exclude<Module, 'libft'>, string> = {
  printf: 'ft_printf',
  gnl: 'get_next_line',
  push_swap: 'main',
};

/** Les boutons au-dessus des fonctions : l'état du test, puis « Relancer ». */
export class Boutons implements vscode.CodeLensProvider, vscode.Disposable {
  private readonly changement = new vscode.EventEmitter<void>();
  readonly onDidChangeCodeLenses = this.changement.event;
  private readonly inscription = vscode.languages.registerCodeLensProvider({ language: 'c', scheme: 'file' }, this);
  private vue: Vue | undefined;
  private enCours: ReadonlySet<string> | 'tout' | undefined;

  /** `enCours` : les fonctions testées en ce moment, ou « tout ». */
  afficher(vue: Vue | undefined, enCours: ReadonlySet<string> | 'tout' | undefined): void {
    this.vue = vue;
    this.enCours = enCours;
    this.changement.fire();
  }

  provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
    const vue = this.vue;
    const chemin = cheminReel(document.uri);
    if (!estActif('boutons') || !vue || !chemin || !estDans(chemin, vue.projet.chemin)) {
      return [];
    }
    const { module } = vue.projet;
    const fonction = module === 'libft' ? basename(chemin, '.c') : PRINCIPALE[module];
    if (module === 'libft' && !FONCTIONS_LIBFT.includes(fonction)) {
      return [];
    }
    const ligne = ligneDeDefinition(document.getText(), fonction);
    if (ligne === undefined) {
      return [];
    }
    const place = document.lineAt(ligne).range;
    const commandes = module === 'libft' ? this.pourLaFonction(vue, fonction, document.isDirty) : this.pourLeProjet(vue, document.isDirty);
    return commandes.map((commande) => new vscode.CodeLens(place, commande));
  }

  dispose(): void {
    this.inscription.dispose();
    this.changement.dispose();
  }

  private pourLaFonction(vue: Vue, fonction: string, brouillon: boolean): vscode.Command[] {
    if (this.enCours === 'tout' || this.enCours?.has(fonction)) {
      return [{ title: '$(sync~spin)\u00a0Test en cours', command: 'tdf.arreterTests', tooltip: 'Arrêter les tests' }];
    }
    const test = vue.test(fonction);
    const relancer = { title: 'Relancer', command: 'tdf.lancerFonction', arguments: [fonction], tooltip: `Tester ${fonction}` };
    if (!test || test.etat === 'absent' || test.etat === 'non teste') {
      return [{ ...relancer, title: '🃏 Tester' }];
    }
    const etat: vscode.Command = { title: libelle(test, { modifie: brouillon || vue.estModifie(fonction), enChantier: vue.enChantier(test) }), command: '' };
    if (test.fauteDuTesteur) {
      etat.tooltip = PAS_TESTABLE;
    } else if (test.etat === 'echec') {
      etat.command = 'tdf.voirEchec';
      etat.arguments = [fonction];
      etat.tooltip = messages(test).map(({ texte }) => texte).join('\n');
    }
    // Un résultat bon et à jour n'a pas besoin d'être relancé.
    const aJour = test.etat === 'reussi' && !brouillon && !vue.estModifie(fonction);
    return aJour ? [etat] : [etat, relancer];
  }

  private pourLeProjet({ projet, bilan, perime }: Vue, brouillon: boolean): vscode.Command[] {
    const { module } = projet;
    const piles = module === 'push_swap' ? [{ title: 'Voir pas à pas', command: 'tdf.piles', tooltip: 'Les deux piles et tes coups, un par un' }] : [];
    if (this.enCours) {
      return [{ title: '$(sync~spin)\u00a0Tests en cours', command: 'tdf.arreterTests', tooltip: 'Arrêter les tests' }];
    }
    if (!bilan) {
      return [{ title: '🃏 Tester', command: 'tdf.lancerTests' }, ...piles];
    }
    const score = bilan.incomplet ? '⚠️ Tests impossibles ici' : `${bilan.ok === bilan.total ? '✅' : '❌'} ${bilan.ok}/${bilan.total}`;
    return [
      { title: `${score}${brouillon || perime ? ' · modifié depuis' : ''}`, command: 'workbench.panel.testResults.view.focus', tooltip: 'Voir le détail, avec l\'attendu et l\'obtenu' },
      { title: 'Relancer', command: 'tdf.lancerTests' },
      ...piles,
    ];
  }
}
