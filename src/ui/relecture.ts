import { readFileSync, statSync } from 'node:fs';
import * as vscode from 'vscode';
import { relire, type Remarque, type Source } from '../noyau/relecture.ts';
import type { Module } from '../noyau/projet.ts';
import { estActif } from '../reglages.ts';
import { adresse, cheminReel } from './chemins.ts';

/** Souligne les fonctions interdites et les prototypes faux, pendant que l'étudiant écrit. */
export class Relecture implements vscode.Disposable {
  private readonly collection = vscode.languages.createDiagnosticCollection('tdf-code');
  remarques: Remarque[] = [];
  /** Les fichiers déjà lus : pendant la frappe, seul le fichier modifié change. */
  private readonly lus = new Map<string, { date: number; source: Source }>();

  afficher(module: Module | undefined, aRelire: string[]): void {
    const sources = module ? aRelire.filter((chemin) => /\.[ch]$/.test(chemin)).flatMap((chemin) => this.source(chemin)) : [];
    this.remarques = module ? relire(module, sources) : [];

    const parFichier = new Map<string, vscode.Diagnostic[]>();
    // Coupé, on ne souligne plus rien. « Prêt à rendre ? » garde les remarques.
    for (const remarque of estActif('relecture') ? this.remarques : []) {
      const { chemin, ligne, debut, fin, genre } = remarque;
      const probleme = new vscode.Diagnostic(new vscode.Range(ligne, debut, ligne, fin), remarque.message, vscode.DiagnosticSeverity.Warning);
      probleme.source = 'tdf';
      probleme.code = genre === 'interdite' ? 'fonction interdite' : 'prototype';
      parFichier.set(chemin, [...(parFichier.get(chemin) ?? []), probleme]);
    }
    this.collection.clear();
    for (const [chemin, problemes] of parFichier) {
      this.collection.set(adresse(chemin), problemes);
    }
  }

  dispose(): void {
    this.collection.dispose();
  }

  /** Le texte de l'éditeur s'il est ouvert, même pas enregistré. Sinon celui du disque. */
  private source(chemin: string): Source[] {
    const ouvert = vscode.workspace.textDocuments.find((document) => document.isDirty && cheminReel(document.uri) === chemin);
    if (ouvert) {
      return [{ chemin, contenu: ouvert.getText() }];
    }
    try {
      const date = statSync(chemin).mtimeMs;
      const lu = this.lus.get(chemin);
      if (lu?.date === date) {
        return [lu.source];
      }
      const source = { chemin, contenu: readFileSync(chemin, 'utf8') };
      this.lus.set(chemin, { date, source });
      return [source];
    } catch {
      this.lus.delete(chemin);
      return [];
    }
  }
}
