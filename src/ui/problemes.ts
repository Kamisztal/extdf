import { readFileSync } from 'node:fs';
import * as vscode from 'vscode';
import type { Test } from '../noyau/bilan.ts';
import type { Definition } from '../noyau/code.ts';
import { decrire, lieuxDuPlantage, responsable } from '../noyau/fuites.ts';
import { adresse } from './chemins.ts';
import type { Vue } from './vue.ts';

/** La ligne sans son indentation. */
function instruction({ chemin, ligne }: Definition): vscode.Range {
  const texte = readFileSync(chemin, 'utf8').split('\n')[ligne] ?? '';
  return new vscode.Range(ligne, texte.length - texte.trimStart().length, ligne, texte.trimEnd().length);
}

function souligner(lieu: Definition, texte: string, gravite: vscode.DiagnosticSeverity, code: string): [string, vscode.Diagnostic] {
  const probleme = new vscode.Diagnostic(instruction(lieu), texte, gravite);
  probleme.source = 'tdf';
  probleme.code = code;
  return [lieu.chemin, probleme];
}

/** Lien cliquable sous un problème, vers une autre ligne qui l'explique. */
function lien({ chemin, ligne }: Definition, texte: string): vscode.DiagnosticRelatedInformation {
  return new vscode.DiagnosticRelatedInformation(new vscode.Location(adresse(chemin), new vscode.Position(ligne, 0)), texte);
}

const { Error: ERREUR, Warning: AVERTISSEMENT, Information: INFORMATION } = vscode.DiagnosticSeverity;

/** Souligne la ligne exacte quand on la connaît : comportement indéfini, plantage, compilation, fuite. */
export class Problemes implements vscode.Disposable {
  private readonly collection = vscode.languages.createDiagnosticCollection('tdf');

  afficher(vue: Vue | undefined): void {
    const parFichier = new Map<string, vscode.Diagnostic[]>();

    for (const test of vue?.bilan?.tests ?? []) {
      for (const [chemin, probleme] of [...this.echec(vue!, test), ...this.fuites(vue!, test)]) {
        parFichier.set(chemin, [...(parFichier.get(chemin) ?? []), probleme]);
      }
    }
    this.collection.clear();
    for (const [chemin, problemes] of parFichier) {
      this.collection.set(adresse(chemin), problemes);
    }
  }

  dispose(): void {
    this.collection.dispose();
  }

  /** Rouge pour une fonction qui marchait, bleu discret tant qu'elle est en chantier. */
  private gravite(vue: Vue, test: Test): vscode.DiagnosticSeverity {
    return vue.enChantier(test) ? INFORMATION : ERREUR;
  }

  private echec(vue: Vue, test: Test): [string, vscode.Diagnostic][] {
    const endroit = test.type === 'FUITE' ? undefined : vue.endroit(test);
    if (!endroit) {
      return [];
    }
    const principal = souligner(endroit, [test.nom, ...test.details].join('\n'), this.gravite(vue, test), test.type);
    // Pour un plantage, ASan dit aussi où le bloc a été réservé et libéré.
    const blocs = lieuxDuPlantage(test).slice(1).flatMap(({ role, ...position }) => {
      const lieu = vue.lieu(position, test.nom);
      return lieu ? [{ role, lieu }] : [];
    });
    principal[1].relatedInformation = blocs.map(({ role, lieu }) => lien(lieu, role));
    return [
      principal,
      ...blocs
        .filter(({ lieu }) => lieu.chemin !== endroit.chemin || lieu.ligne !== endroit.ligne)
        .map(({ role, lieu }) => {
          const second = souligner(lieu, `${test.nom} : ${role}, puis ${test.details[0] ?? 'plantage'}`, vue.enChantier(test) ? INFORMATION : AVERTISSEMENT, test.type);
          second[1].relatedInformation = [lien(endroit, 'plante ici')];
          return second;
        }),
    ];
  }

  private fuites(vue: Vue, test: Test): [string, vscode.Diagnostic][] {
    return (test.fuites ?? []).flatMap((fuite) => {
      const coupable = responsable(fuite, test.nom);
      const lieu = vue.lieu(coupable, test.nom);
      if (!lieu) {
        return [];
      }
      const probleme = souligner(lieu, `${test.nom} : la mémoire réservée ici fuit\n${decrire(fuite)}`, this.gravite(vue, test), 'FUITE');
      probleme[1].relatedInformation = fuite.appels
        .filter((appel) => appel !== coupable)
        .flatMap((appel) => {
          const autre = vue.lieu(appel, test.nom);
          return autre ? [lien(autre, appel === fuite.appels[0] ? `le malloc est dans ${appel.fonction}` : `en passant par ${appel.fonction}`)] : [];
        });
      return [probleme];
    });
  }
}
