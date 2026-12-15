import { readFileSync } from 'node:fs';
import * as vscode from 'vscode';
import type { Definition } from '../noyau/code.ts';
import { adresse } from './chemins.ts';
import type { Vue } from './vue.ts';

/** La ligne sans son indentation. */
function instruction({ chemin, ligne }: Definition): vscode.Range {
  const texte = readFileSync(chemin, 'utf8').split('\n')[ligne] ?? '';
  return new vscode.Range(ligne, texte.length - texte.trimStart().length, ligne, texte.trimEnd().length);
}

/** Souligne la ligne exacte quand tdf la donne : comportement indéfini, plantage, compilation. */
export class Problemes implements vscode.Disposable {
  private readonly collection = vscode.languages.createDiagnosticCollection('tdf');

  afficher(vue: Vue | undefined): void {
    const parFichier = new Map<string, vscode.Diagnostic[]>();

    for (const test of vue?.bilan?.tests ?? []) {
      const endroit = vue?.endroit(test);
      if (endroit) {
        const probleme = new vscode.Diagnostic(instruction(endroit), [test.nom, ...test.details].join('\n'), vscode.DiagnosticSeverity.Error);
        probleme.source = 'tdf';
        probleme.code = test.type;
        parFichier.set(endroit.chemin, [...(parFichier.get(endroit.chemin) ?? []), probleme]);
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
}
