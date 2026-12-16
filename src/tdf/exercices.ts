import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  codeDeLangue, fichiersDemandes, lireCorrection, lireEtat, lireListe, type Correction, type Exercice, type Session, type Source,
} from '../noyau/exam.ts';
import type { Testeur } from './installation.ts';
import { environnement, executer } from './lanceur.ts';

/** Une correction dure quelques secondes. Au-delà, quelque chose est bloqué. */
const DELAI = 120_000;

function lire(fichier: string): string | undefined {
  try {
    return readFileSync(fichier, 'utf8');
  } catch {
    return undefined;
  }
}

/**
 * Les exercices de tdf : la banque et l'examshell. tdf prépare, corrige et note lui-même ;
 * ici on l'appelle avec les mêmes options que son menu (--banque-liste, --banque-ouvrir, --banque-corriger).
 */
export class Exercices {
  private readonly testeur: Testeur;
  private readonly dossierNorminette: string | undefined;
  /** Libft de l'étudiant : les entraînements Libft s'en servent. */
  private readonly libft: string | undefined;

  constructor(testeur: Testeur, { dossierNorminette, libft }: { dossierNorminette?: string; libft?: string } = {}) {
    this.testeur = testeur;
    this.dossierNorminette = dossierNorminette;
    this.libft = libft;
  }

  async lister(): Promise<Exercice[]> {
    const { sortie } = await this.lancer('--banque-liste');
    const exercices = lireListe(sortie);
    if (exercices.length === 0) {
      throw new Error(sortie.trim().split('\n').at(-1) || 'tdf n\'a donné aucun exercice');
    }
    return exercices;
  }

  /** Prépare le dossier de travail et rend les fichiers à écrire. Un fichier déjà commencé est gardé. */
  async ouvrir({ source, nom }: Exercice): Promise<string[]> {
    const { sortie } = await this.lancer('--banque-ouvrir', source, nom);
    const dossier = sortie.trim().split('\n').at(-1) ?? '';
    if (!dossier.endsWith(join('banque_travail', source, nom))) {
      throw new Error(`tdf n'a pas préparé ${nom}`);
    }
    return this.creer(dossier, source, nom);
  }

  async corriger({ source, nom }: Exercice): Promise<Correction> {
    const { sortie, code } = await this.lancer('--banque-corriger', source, nom);
    return lireCorrection(sortie, code);
  }

  sujet(source: Source, nom: string, langue: number): string {
    const dossier = join(this.testeur.racine, 'banque', source, nom);
    return lire(join(dossier, `sujet.${codeDeLangue(langue)}.txt`)) ?? lire(join(dossier, 'sujet.fr.txt')) ?? 'Sujet introuvable.';
  }

  // ── Examshell ────────────────────────────────────────────────

  /**
   * Compile l'examshell avant d'ouvrir le terminal. Sur Mac, tdf s'arrête en pleine compilation quand il
   * affiche sa barre de chargement dans un terminal (le bash 3.2 d'Apple lit mal « $vide… » suivi d'un accent).
   */
  async compilerExamshell(): Promise<void> {
    const { sortie, code } = await this.lancer('--liste');
    if (code !== 0) {
      throw new Error(sortie.trim().split('\n')[0] || 'l\'examshell ne démarre pas');
    }
  }

  get fichierEtat(): string {
    return join(this.testeur.racine, 'exam', 'etat');
  }

  get dossierRendu(): string {
    return join(this.testeur.racine, 'exam', 'rendu');
  }

  session(): Session | undefined {
    return lireEtat(lire(this.fichierEtat) ?? '');
  }

  /** Les fichiers à rendre pour l'exercice de l'examen en cours, créés vides s'ils manquent. */
  fichiersARendre(nom: string): string[] {
    return this.creer(join(this.dossierRendu, nom), 'exam', nom);
  }

  // ── Outils ───────────────────────────────────────────────────

  private creer(dossier: string, source: Source, nom: string): string[] {
    mkdirSync(dossier, { recursive: true });
    const demandes = fichiersDemandes(lire(join(this.testeur.racine, 'banque', source, nom, 'meta')) ?? '');
    return demandes.map((fichier) => {
      const chemin = join(dossier, fichier);
      try {
        writeFileSync(chemin, '', { flag: 'wx' });
      } catch {
        // Déjà commencé : on n'y touche pas.
      }
      return chemin;
    });
  }

  private async lancer(...args: string[]): Promise<{ sortie: string; code: number }> {
    const temporaire = mkdtempSync(join(tmpdir(), 'tdf-vscode-'));
    let sortie = '';
    try {
      const code = await executer([join(this.testeur.racine, 'modules', 'exam', 'run.sh'), ...args], {
        cwd: this.testeur.racine,
        env: {
          ...environnement(temporaire, this.dossierNorminette),
          TDF_RACINE: this.testeur.racine,
          ...(this.libft ? { TDF_LIBFT: this.libft } : {}),
        },
        signal: AbortSignal.timeout(DELAI),
        surSortie: (texte) => { sortie += texte; },
      });
      return { sortie, code };
    } finally {
      rmSync(temporaire, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}
