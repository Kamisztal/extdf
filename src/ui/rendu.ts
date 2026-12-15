import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import * as vscode from 'vscode';
import { expliquer, parasites, type Parasite } from '../noyau/fichiers.ts';
import type { Projet } from '../noyau/projet.ts';
import { estActif } from '../reglages.ts';
import { message } from '../services.ts';
import { lireDepot, type EtatDuDepot } from '../tdf/git.ts';
import { surveiller } from '../tdf/surveillance.ts';
import { adresse } from './chemins.ts';

function lire(chemin: string): string {
  try {
    return readFileSync(chemin, 'utf8');
  } catch {
    // Supprimé du disque, mais pas encore de git.
    return '';
  }
}

/** Ce que l'étudiant va rendre, vu par git. Met en rouge les fichiers en trop. */
export class Rendu implements vscode.FileDecorationProvider, vscode.Disposable {
  private readonly journal: vscode.LogOutputChannel;
  private readonly decorations = new vscode.EventEmitter<undefined>();
  private readonly changement = new vscode.EventEmitter<void>();
  private readonly inscription: vscode.Disposable;
  /** Git impose sa couleur aux noms de fichiers. Un problème signalé passe devant : le nom est vraiment rouge. */
  private readonly problemes = vscode.languages.createDiagnosticCollection('tdf-rendu');
  private surveillance: { dispose(): void } | undefined;
  private projet: Projet | undefined;
  private rouges = new Map<string, Parasite>();
  /** Numéro de la lecture en cours : une lecture plus ancienne qui finit après est ignorée. */
  private lecture = 0;

  readonly onDidChangeFileDecorations = this.decorations.event;
  readonly surChangement = this.changement.event;

  parasites: Parasite[] = [];
  /** Fichiers dont on relit le code, en chemins complets : ceux du rendu, et les .c pas encore dans le Makefile. */
  aRelire: string[] = [];
  /** Fichiers à rendre que git ne suit pas encore. */
  oublies: string[] = [];
  git: EtatDuDepot['git'];

  constructor(journal: vscode.LogOutputChannel) {
    this.journal = journal;
    this.inscription = vscode.window.registerFileDecorationProvider(this);
  }

  /** À appeler quand le projet change ou quand des fichiers ont bougé. */
  async relire(projet: Projet | undefined): Promise<void> {
    if (projet?.chemin !== this.projet?.chemin) {
      this.surveillance?.dispose();
      // « git add » et « git commit » dans un terminal changent ce fichier.
      this.surveillance = projet && surveiller([join(projet.chemin, '.git', 'index')], () => void this.relire(this.projet));
    }
    this.projet = projet;
    const numero = ++this.lecture;
    let depot: EtatDuDepot = { fichiers: [] };
    if (projet) {
      try {
        depot = await lireDepot(projet.chemin);
      } catch (erreur) {
        this.journal.warn(`Lecture des fichiers à rendre : ${message(erreur)}`);
      }
    }
    if (numero === this.lecture) {
      this.ranger(projet, depot);
    }
  }

  provideFileDecoration(uri: vscode.Uri): vscode.FileDecoration | undefined {
    const parasite = this.rouges.get(uri.toString());
    if (!parasite) {
      return undefined;
    }
    if (parasite.aCompiler) {
      return new vscode.FileDecoration('!', expliquer(parasite), new vscode.ThemeColor('list.warningForeground'));
    }
    return new vscode.FileDecoration('✗', `En trop dans le rendu : ${expliquer(parasite)}`, new vscode.ThemeColor('tdf.echec'));
  }

  dispose(): void {
    this.surveillance?.dispose();
    this.inscription.dispose();
    this.problemes.dispose();
    this.decorations.dispose();
    this.changement.dispose();
  }

  private ranger(projet: Projet | undefined, depot: EtatDuDepot): void {
    const racine = projet?.chemin ?? '';
    const contenu = (forme: RegExp) =>
      depot.fichiers.filter(({ chemin }) => forme.test(chemin)).map(({ chemin }) => lire(join(racine, chemin))).join('\n');

    this.parasites = projet
      ? parasites(depot.fichiers, {
          module: projet.module,
          makefiles: contenu(/(^|\/)Makefile$/),
          inclus: new Set([...contenu(/\.[ch]$/).matchAll(/#\s*include\s*["<]([^">]+)[">]/g)].map(([, nom]) => basename(nom!))),
        })
      : [];
    const horsSujet = new Set(this.parasites.filter(({ aCompiler }) => !aCompiler).map(({ chemin }) => chemin));
    this.aRelire = depot.fichiers.filter(({ chemin }) => !horsSujet.has(chemin)).map(({ chemin }) => join(racine, chemin));
    const refuses = new Set(this.parasites.map(({ chemin }) => chemin));
    this.oublies = depot.fichiers.filter(({ chemin, suivi }) => !suivi && !refuses.has(chemin)).map(({ chemin }) => chemin);
    this.git = depot.git;
    // Coupé, rien ne change dans l'explorateur. « Prêt à rendre ? » garde la liste.
    const aMontrer = estActif('fichiersEnTrop') ? this.parasites : [];
    this.rouges = new Map(aMontrer.map((parasite) => [adresse(join(racine, parasite.chemin)).toString(), parasite]));
    this.problemes.clear();
    for (const parasite of aMontrer.filter(({ aCompiler }) => !aCompiler)) {
      const probleme = new vscode.Diagnostic(new vscode.Range(0, 0, 0, 0), `En trop dans le rendu : ${expliquer(parasite)}`, vscode.DiagnosticSeverity.Error);
      probleme.source = 'tdf';
      probleme.code = 'fichier en trop';
      this.problemes.set(adresse(join(racine, parasite.chemin)), [probleme]);
    }
    this.decorations.fire(undefined);
    this.changement.fire();
  }
}
