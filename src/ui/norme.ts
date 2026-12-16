import { readFileSync } from 'node:fs';
import * as vscode from 'vscode';
import { fichiersDeCode } from '../noyau/code.ts';
import { aSouligner, type ErreurDeNorme } from '../noyau/norme.ts';
import type { Projet } from '../noyau/projet.ts';
import { estActif } from '../reglages.ts';
import type { Norminette } from '../tdf/norminette.ts';
import { adresse } from './chemins.ts';
import { extensionQuiFaitDeja } from './voisines.ts';

function estVerifiable(chemin: string): boolean {
  return chemin.endsWith('.c') || chemin.endsWith('.h');
}

function probleme(erreur: ErreurDeNorme, lignes: string[]): vscode.Diagnostic {
  const numero = Math.min(erreur.ligne, lignes.length) - 1;
  const [debut, fin] = aSouligner(lignes[numero] ?? '', erreur.colonne);
  const resultat = new vscode.Diagnostic(
    new vscode.Range(numero, debut, numero, fin),
    erreur.texte,
    erreur.simpleRemarque ? vscode.DiagnosticSeverity.Information : vscode.DiagnosticSeverity.Warning,
  );
  resultat.source = 'Norme';
  resultat.code = erreur.code;
  return resultat;
}

/** Souligne les erreurs de norme : tout le projet à l'ouverture, puis chaque fichier enregistré. */
export class Norme implements vscode.Disposable {
  private readonly collection = vscode.languages.createDiagnosticCollection('norme');
  private readonly norminette: Norminette;
  private readonly journal: vscode.LogOutputChannel;
  private readonly changement = new vscode.EventEmitter<void>();
  private projet: Projet | undefined;
  /** Les vérifications se suivent : la plus récente a toujours le dernier mot. */
  private file: Promise<void> = Promise.resolve();

  readonly surChangement = this.changement.event;
  /** Nombre d'erreurs et première ligne, par fichier en faute. */
  readonly erreurs = new Map<string, { nombre: number; ligne: number }>();

  constructor(norminette: Norminette, journal: vscode.LogOutputChannel) {
    this.norminette = norminette;
    this.journal = journal;
  }

  get active(): boolean {
    return estActif('norminette');
  }

  /** Vérifie tout le projet s'il vient de changer, ou si `force` est vrai. */
  async ouvrir(projet: Projet | undefined, force = false): Promise<void> {
    if (!force && projet?.chemin === this.projet?.chemin) {
      return;
    }
    this.projet = projet;
    this.collection.clear();
    this.erreurs.clear();
    this.changement.fire();
    if (projet) {
      await this.verifier(fichiersDeCode(projet.chemin).map(({ chemin }) => chemin));
    }
  }

  verifier(chemins: string[]): Promise<void> {
    const fichiers = chemins.filter(estVerifiable);
    if (this.active && fichiers.length > 0) {
      this.file = this.file.then(() => this.lancer(fichiers));
    }
    return this.file;
  }

  oublier(uris: readonly vscode.Uri[]): void {
    for (const uri of uris) {
      this.collection.delete(uri);
      for (const chemin of this.erreurs.keys()) {
        if (adresse(chemin).toString() === uri.toString()) {
          this.erreurs.delete(chemin);
        }
      }
    }
  }

  dispose(): void {
    this.changement.dispose();
    this.collection.dispose();
  }

  private async lancer(fichiers: string[]): Promise<void> {
    const projet = this.projet;
    try {
      const rapport = await this.norminette.verifier(fichiers);
      if (projet !== this.projet) {
        return;
      }
      for (const { chemin, erreurs } of rapport) {
        const lignes = readFileSync(chemin, 'utf8').split('\n');
        // Une autre extension les souligne déjà : on compte les erreurs sans les afficher deux fois.
        this.collection.set(adresse(chemin), extensionQuiFaitDeja('norminette') ? [] : erreurs.map((erreur) => probleme(erreur, lignes)));
        const graves = erreurs.filter(({ simpleRemarque }) => !simpleRemarque);
        if (graves.length > 0) {
          this.erreurs.set(chemin, { nombre: graves.length, ligne: graves[0]!.ligne - 1 });
        } else {
          this.erreurs.delete(chemin);
        }
      }
      this.changement.fire();
    } catch (erreur) {
      this.journal.warn(`Norminette : ${erreur instanceof Error ? erreur.message : String(erreur)}`);
    }
  }
}
