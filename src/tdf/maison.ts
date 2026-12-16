import { readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { cheminTeste } from '../noyau/bilan.ts';
import type { Module, Projet } from '../noyau/projet.ts';

/** Un .res et le moment où tdf l'a écrit. */
export interface Resultat {
  contenu: string;
  date: Date;
}

export interface Derniere extends Resultat {
  /** Tentative d'avant, seulement quand on est sûr qu'elle vient du même projet. */
  avant?: string;
}

interface Preuve {
  module: string;
  chemin: string;
  /** Secondes depuis 1970. */
  quand: number;
}

const MODULES: Module[] = ['libft', 'printf', 'gnl', 'push_swap'];

function lire(fichier: string): string | undefined {
  try {
    return readFileSync(fichier, 'utf8');
  } catch {
    return undefined;
  }
}

/**
 * Le dossier ~/.testeur_des_fous. L'extension le lit et n'y écrit jamais :
 * c'est la sauvegarde du joueur.
 */
export class Maison {
  readonly dossier: string;

  constructor(dossier = join(homedir(), '.testeur_des_fous')) {
    this.dossier = dossier;
  }

  /** Fichiers dont un changement peut apporter un nouveau résultat. */
  get fichiersASurveiller(): string[] {
    return [this.fichier('preuves.txt'), ...MODULES.map((module) => this.fichier('derniere', `${module}.res`))];
  }

  get daltonien(): boolean {
    return lire(this.fichier('couleurs.txt'))?.startsWith('1') ?? false;
  }

  /** Numéro de la langue choisie dans tdf : 0 pour le français. */
  get langue(): number {
    return Number.parseInt(lire(this.fichier('langue.txt')) ?? '', 10) || 0;
  }

  /** « Conditions réelles » dans les réglages de l'examshell. */
  get conditionsReelles(): boolean {
    return /^reel=1$/m.test(lire(this.fichier('exam.cfg')) ?? '');
  }

  /**
   * Dernier résultat écrit par tdf pour ce projet. tdf ne garde qu'un fichier par module,
   * tous projets confondus : on ne rend rien si le fichier vient d'un autre dossier.
   */
  derniere(projet: Projet): Derniere | undefined {
    const fichier = this.fichier('derniere', `${projet.module}.res`);
    const contenu = lire(fichier);
    if (!contenu) {
      return undefined;
    }
    const date = statSync(fichier).mtime;
    const preuves = this.preuves().filter((preuve) => preuve.module === projet.module);

    if (cheminTeste(contenu) !== projet.chemin && !this.prouve(preuves, projet, date)) {
      return undefined;
    }
    const seul = preuves.length > 0 && preuves.every((preuve) => preuve.chemin === projet.chemin);
    return { contenu, date, avant: seul ? lire(this.fichier('derniere', `${projet.module}.avant.res`)) : undefined };
  }

  /** tdf note une preuve juste après chaque test : la plus récente désigne le propriétaire du .res. */
  private prouve(preuves: Preuve[], projet: Projet, date: Date): boolean {
    const ecriture = Math.floor(date.getTime() / 1000);
    const recentes = preuves.filter((preuve) => preuve.quand >= ecriture).sort((a, b) => b.quand - a.quand);
    return recentes[0]?.chemin === projet.chemin;
  }

  /** preuves.txt : module, chemin, date, empreinte, tests, rendu, norme, git. */
  private preuves(): Preuve[] {
    return (lire(this.fichier('preuves.txt')) ?? '')
      .split('\n')
      .map((ligne) => ligne.split('\t'))
      .filter((champs) => champs.length >= 3)
      .map(([module = '', chemin = '', quand]) => ({ module, chemin, quand: Number(quand) }));
  }

  private fichier(...morceaux: string[]): string {
    return join(this.dossier, ...morceaux);
  }
}
