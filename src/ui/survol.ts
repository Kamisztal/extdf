import * as vscode from 'vscode';
import { decrire, responsable } from '../noyau/fuites.ts';
import { estDans } from '../noyau/projet.ts';
import { FICHES } from '../noyau/sujet.ts';
import { estActif } from '../reglages.ts';
import { cheminReel } from './chemins.ts';
import { echapper } from './presentation.ts';
import type { Vue } from './vue.ts';
import { libelle } from './vueTest.ts';

const MAX_CAS = 5;

/** Au survol d'une fonction : ce que le sujet demande, où on en est, et les cas qui échouent. */
export class Survol implements vscode.HoverProvider, vscode.Disposable {
  private readonly inscription = vscode.languages.registerHoverProvider({ language: 'c', scheme: 'file' }, this);
  private vue: Vue | undefined;

  afficher(vue: Vue | undefined): void {
    this.vue = vue;
  }

  provideHover(document: vscode.TextDocument, position: vscode.Position): vscode.Hover | undefined {
    if (!estActif('survol')) {
      return undefined;
    }
    const place = document.getWordRangeAtPosition(position, /\w+/);
    const nom = place && document.getText(place);
    const fiche = nom && FICHES.get(nom);
    const chemin = cheminReel(document.uri);
    if (!fiche || !this.vue || !chemin || !estDans(chemin, this.vue.projet.chemin)) {
      return undefined;
    }
    const texte = new vscode.MarkdownString(`**🃏 ${nom}**`);
    // Seule cette commande peut être lancée depuis le texte.
    texte.isTrusted = { enabledCommands: ['tdf.lancerFonction'] };
    texte.appendCodeblock(fiche.prototype, 'c');
    texte.appendMarkdown(`${fiche.texte}\n\n`);
    texte.appendMarkdown(`Fonctions autorisées : ${fiche.autorisees?.map((autorisee) => `\`${autorisee}\``).join(', ') ?? 'aucune'}`);
    for (const bloc of this.etat(this.vue, nom)) {
      texte.appendMarkdown(`\n\n${bloc}`);
    }
    return new vscode.Hover(texte, place);
  }

  dispose(): void {
    this.inscription.dispose();
  }

  private etat(vue: Vue, nom: string): string[] {
    if (vue.projet.module !== 'libft') {
      return [];
    }
    const test = vue.test(nom);
    const arguments_ = encodeURIComponent(JSON.stringify([nom]));
    const blocs = ['---', `${libelle(test, { modifie: vue.estModifie(nom), enChantier: !!test && vue.enChantier(test) })} · [Tester](command:tdf.lancerFonction?${arguments_})`];
    if (test?.etat !== 'echec' || test.fauteDuTesteur) {
      return blocs;
    }
    const cas = test.details.slice(0, MAX_CAS).map((detail) => `- ${echapper(detail)}`);
    const fuites = (test.fuites ?? []).map((fuite) => {
      const { fichier, ligne } = responsable(fuite, nom);
      return `- ${echapper(`${fichier} ligne ${ligne} : ${decrire(fuite)}`)}`;
    });
    return [...blocs, [...cas, ...fuites].join('\n')];
  }
}
