import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { comparer, lireBilan, type Bilan, type Comparaison } from '../noyau/bilan.ts';
import type { Projet } from '../noyau/projet.ts';
import type { Maison, Resultat } from './maison.ts';

export interface Score {
  bilan: Bilan;
  date: Date;
  evolution?: Comparaison;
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
      evolution: avant && comparer(lireBilan(projet.module, avant.contenu), bilan),
    };
  }

  enregistrer(projet: Projet, { contenu, date }: Resultat): void {
    const fichier = this.fichier(projet);
    mkdirSync(dirname(fichier), { recursive: true });
    const connu = this.charger(fichier);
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

  /** Reprend le dernier résultat de l'interface de tdf s'il est plus récent. Rend vrai si c'est le cas. */
  synchroniser(projet: Projet, maison: Maison): boolean {
    const derniere = maison.derniere(projet);
    if (!derniere || !lireBilan(projet.module, derniere.contenu).termine) {
      return false;
    }
    const connu = this.charger(this.fichier(projet));
    if (connu && connu.date.getTime() >= derniere.date.getTime()) {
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
