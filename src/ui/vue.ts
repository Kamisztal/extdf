import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import type { Bilan, Test } from '../noyau/bilan.ts';
import { chercherDefinitions, type Definition, type FichierDeCode } from '../noyau/code.ts';
import { trouverPosition, type Position } from '../noyau/details.ts';
import { responsable } from '../noyau/fuites.ts';
import { lireHeader, type Header } from '../noyau/header42.ts';
import { FONCTIONS_LIBFT } from '../noyau/libft.ts';
import type { Projet } from '../noyau/projet.ts';
import { dateDuTest, enChantier, modifiesDepuis, type Score } from '../tdf/depot.ts';

function lire(chemin: string): string {
  try {
    return readFileSync(chemin, 'utf8');
  } catch {
    // Supprimé depuis la photo.
    return '';
  }
}

/**
 * Photo du projet ouvert, partagée par l'onglet Tests, les boutons et les soulignements.
 * Elle se refait en entier à chaque changement : rien à garder synchronisé.
 */
export class Vue {
  readonly projet: Projet;
  readonly score: Score | undefined;
  readonly fichiers: FichierDeCode[];
  /** Où chaque fonction de la Libft est écrite. */
  readonly definitions: ReadonlyMap<string, Definition>;
  /** Fichiers changés après leur test. */
  readonly modifies: ReadonlySet<string>;

  private entetes: Header[] | undefined;

  constructor(projet: Projet, score: Score | undefined, fichiers: FichierDeCode[]) {
    this.projet = projet;
    this.score = score;
    this.fichiers = fichiers;
    this.definitions = projet.module === 'libft' ? chercherDefinitions(fichiers, FONCTIONS_LIBFT) : new Map();
    this.modifies = new Set(score ? modifiesDepuis(score, fichiers) : []);
  }

  get bilan(): Bilan | undefined {
    return this.score?.bilan;
  }

  /** Les headers 42 déjà écrits dans le projet, lus seulement si on en a besoin. */
  get headers(): readonly Header[] {
    this.entetes ??= this.fichiers.flatMap(({ chemin }) => lireHeader(lire(chemin)) ?? []);
    return this.entetes;
  }

  get perime(): boolean {
    return this.modifies.size > 0;
  }

  test(nom: string): Test | undefined {
    return this.bilan?.tests.find((test) => test.nom === nom);
  }

  /** Vrai pour une fonction de la Libft qui n'a encore jamais réussi ses tests. */
  enChantier(test: Test): boolean {
    return this.score ? enChantier(this.score, test) : this.projet.module === 'libft' && test.etat === 'echec' && !test.fauteDuTesteur;
  }

  /** Vrai si la fonction a changé depuis son test. Hors Libft, tout le projet compte. */
  estModifie(nom: string): boolean {
    if (this.projet.module !== 'libft') {
      return this.perime;
    }
    const definition = this.definitions.get(nom);
    return definition !== undefined && this.modifies.has(definition.chemin);
  }

  /**
   * Ligne de code accusée par tdf, si elle est dans le projet et n'a pas bougé depuis le test.
   */
  endroit(test: Test): Definition | undefined {
    if (test.etat !== 'echec') {
      return undefined;
    }
    const [fuite] = test.fuites ?? [];
    const position = test.type === 'FUITE' && fuite ? responsable(fuite, test.nom) : trouverPosition(test.details);
    return position && this.lieu(position, test.nom);
  }

  /** Cette position dans le projet, ou undefined si le fichier a changé depuis le test de `nom`. */
  lieu(position: Position, nom: string): Definition | undefined {
    const quand = this.score && dateDuTest(this.score, nom);
    const fichier = this.fichiers.find(({ chemin }) => basename(chemin) === position.fichier);
    if (!fichier || !quand || fichier.date > quand.getTime()) {
      return undefined;
    }
    return { chemin: fichier.chemin, ligne: position.ligne - 1 };
  }
}
