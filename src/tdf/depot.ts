import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { comparer, lireBilan, type Bilan, type Comparaison, type Test } from '../noyau/bilan.ts';
import type { FichierDeCode } from '../noyau/code.ts';
import { dejaReussies, fusionner, retenirLesReussites, retestees } from '../noyau/fusion.ts';
import type { Projet } from '../noyau/projet.ts';
import type { Maison, Resultat } from './maison.ts';

export interface Score {
  bilan: Bilan;
  /** Dernier test complet. */
  date: Date;
  /** Fonctions retestées seules depuis, avec leur propre date. */
  retestees: ReadonlyMap<string, Date>;
  /** Libft : fonctions qui ont réussi au moins une fois. Les autres sont encore en chantier. */
  reussies: ReadonlySet<string>;
  evolution?: Comparaison;
}

/** Vrai pour un échec qui n'a rien d'une régression : cette fonction n'a encore jamais réussi. */
export function enChantier({ bilan, reussies }: Score, { nom, etat, fauteDuTesteur }: Test): boolean {
  return bilan.module === 'libft' && etat === 'echec' && !fauteDuTesteur && !reussies.has(nom);
}

/** Moment où cette fonction a été testée pour la dernière fois. */
export function dateDuTest(score: Score, nom: string): Date {
  return score.retestees.get(nom) ?? score.date;
}

/** Fichiers de code modifiés après le test qui les concerne. ft_atoi.c concerne ft_atoi, libft.h concerne tout. */
export function modifiesDepuis(score: Score, fichiers: FichierDeCode[]): string[] {
  return fichiers
    .filter(({ chemin, date }) => date > dateDuTest(score, basename(chemin, '.c')).getTime())
    .map(({ chemin }) => chemin);
}

/**
 * Les résultats gardés par l'extension, un dossier par projet, avec les mêmes noms
 * que tdf : <module>.res et <module>.avant.res.
 *
 * Il existe parce que tdf n'écrit libft.res et printf.res que depuis son interface,
 * et parce qu'il ne garde qu'un résultat par module.
 */
export class Depot {
  private readonly dossier: string;

  constructor(dossier: string) {
    this.dossier = dossier;
  }

  lire(projet: Projet): Score | undefined {
    const resultat = this.charger(this.fichier(projet));
    if (!resultat) {
      return undefined;
    }
    const bilan = lireBilan(projet.module, resultat.contenu);
    const avant = this.charger(this.fichier(projet, '.avant'));
    return {
      bilan,
      date: resultat.date,
      retestees: retestees(resultat.contenu),
      reussies: projet.module === 'libft' ? dejaReussies(resultat.contenu) : new Set(),
      evolution: avant && comparer(lireBilan(projet.module, avant.contenu), bilan),
    };
  }

  enregistrer(projet: Projet, resultat: Resultat): void {
    const { date } = resultat;
    const fichier = this.fichier(projet);
    mkdirSync(dirname(fichier), { recursive: true });
    const connu = this.charger(fichier);
    const contenu = projet.module === 'libft' ? retenirLesReussites(connu?.contenu ?? '', resultat.contenu) : resultat.contenu;
    // Le même résultat relu deux fois (gnl, push_swap) ne doit pas effacer la tentative d'avant.
    if (connu && connu.contenu !== contenu) {
      renameSync(fichier, this.fichier(projet, '.avant'));
    }
    // Écrit à côté puis renommé : une autre fenêtre ne lit jamais un fichier à moitié écrit.
    const brouillon = `${fichier}.${process.pid}`;
    writeFileSync(brouillon, contenu);
    utimesSync(brouillon, date, date);
    renameSync(brouillon, fichier);
  }

  /** Range le résultat de quelques fonctions de la Libft dans le dernier résultat complet. */
  completer(projet: Projet, { contenu, date }: Resultat): void {
    const connu = this.charger(this.fichier(projet));
    this.enregistrer(projet, { contenu: fusionner(connu?.contenu ?? '', contenu, date), date: connu?.date ?? date });
  }

  /** Reprend le dernier résultat de l'interface de tdf s'il est plus récent. Rend vrai si c'est le cas. */
  synchroniser(projet: Projet, maison: Maison): boolean {
    const derniere = maison.derniere(projet);
    if (!derniere || !lireBilan(projet.module, derniere.contenu).termine) {
      return false;
    }
    const connu = this.charger(this.fichier(projet));
    const dates = connu ? [connu.date, ...retestees(connu.contenu).values()] : [];
    if (dates.some((date) => date >= derniere.date)) {
      return false;
    }
    if (!connu && derniere.avant) {
      this.enregistrer(projet, { contenu: derniere.avant, date: derniere.date });
    }
    this.enregistrer(projet, derniere);
    return true;
  }

  private charger(fichier: string): Resultat | undefined {
    try {
      return { contenu: readFileSync(fichier, 'utf8'), date: statSync(fichier).mtime };
    } catch {
      return undefined;
    }
  }

  private fichier(projet: Projet, suffixe = ''): string {
    const cle = createHash('sha1').update(projet.chemin).digest('hex').slice(0, 12);
    return join(this.dossier, cle, `${projet.module}${suffixe}.res`);
  }
}
