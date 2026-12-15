import { basename } from 'node:path';
import type { Bilan, Test } from '../noyau/bilan.ts';
import { chercherDefinitions, type Definition, type FichierDeCode } from '../noyau/code.ts';
import { trouverPosition } from '../noyau/details.ts';
import { FONCTIONS_LIBFT } from '../noyau/libft.ts';
import type { Projet } from '../noyau/projet.ts';
import { dateDuTest, modifiesDepuis, type Score } from '../tdf/depot.ts';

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

  get perime(): boolean {
    return this.modifies.size > 0;
  }

  test(nom: string): Test | undefined {
    return this.bilan?.tests.find((test) => test.nom === nom);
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
   * `quand` : l'heure du test, s'il est trop récent pour être dans le score.
   */
  endroit(test: Test, quand = this.score && dateDuTest(this.score, test.nom)): Definition | undefined {
    const position = test.etat === 'echec' ? trouverPosition(test.details) : undefined;
    const fichier = position && this.fichiers.find(({ chemin }) => basename(chemin) === position.fichier);
    if (!position || !fichier || !quand || fichier.date > quand.getTime()) {
      return undefined;
    }
    return { chemin: fichier.chemin, ligne: position.ligne - 1 };
  }
}
