import { execFile } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';
import { fichiersDeCode } from '../noyau/code.ts';
import { lireCoups, type Strategie } from '../noyau/piles.ts';
import type { Projet } from '../noyau/projet.ts';

const executer = promisify(execFile);
const DELAI_MAKE = 60_000;
const DELAI = 10_000;

interface Echec {
  code?: number | string;
  signal?: string;
  killed?: boolean;
  stderr?: string;
}

export interface Essai {
  coups: string[];
  /** Pourquoi ce résultat n'est pas bon, en une phrase. */
  probleme?: string;
}

/**
 * Le push_swap de l'étudiant, compilé avec son Makefile dans une copie : rien n'apparaît dans son projet.
 * Il n'est recompilé que si le code a changé.
 */
export class PushSwap {
  private copie: { dossier: string; empreinte: string } | undefined;

  async lancer(projet: Projet, nombres: number[], strategie: Strategie): Promise<Essai> {
    const dossier = await this.compiler(projet);
    try {
      const { stdout } = await executer(join(dossier, 'push_swap'), [...(strategie ? [strategie] : []), ...nombres.map(String)], {
        cwd: dossier, timeout: DELAI, killSignal: 'SIGKILL', maxBuffer: 16 * 1024 * 1024,
      });
      const { coups, intrus } = lireCoups(stdout);
      return { coups, probleme: intrus === undefined ? undefined : `« ${intrus.slice(0, 40)} » n'est pas un coup.` };
    } catch (erreur) {
      const { code, signal, killed, stderr } = erreur as Echec;
      const probleme = code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER' ? 'Des millions de coups : ton programme tourne en rond ?'
        : killed ? 'Aucune réponse après 10 secondes : boucle infinie ?'
        : signal ? `Ton programme a planté (${signal}).`
        : stderr?.includes('Error') ? 'Ton programme a répondu « Error ».'
        : `Ton programme s'est arrêté avec le code ${code}.`;
      return { coups: [], probleme };
    }
  }

  dispose(): void {
    if (this.copie) {
      rmSync(this.copie.dossier, { recursive: true, force: true });
      this.copie = undefined;
    }
  }

  private async compiler(projet: Projet): Promise<string> {
    const empreinte = [projet.chemin, ...fichiersDeCode(projet.chemin).map(({ chemin, date }) => `${chemin}:${date}`)].join('|');
    if (this.copie?.empreinte === empreinte) {
      return this.copie.dossier;
    }
    this.dispose();
    const dossier = mkdtempSync(join(tmpdir(), 'tdf-vscode-piles-'));
    try {
      cpSync(projet.chemin, dossier, {
        recursive: true,
        // Les .o copiés paraîtraient à jour : on repart du code.
        filter: (chemin) => !['.git', 'node_modules', 'push_swap'].includes(chemin === projet.chemin ? '' : basename(chemin)) && !/\.(o|a|d)$/.test(chemin),
      });
      await executer('make', [], { cwd: dossier, timeout: DELAI_MAKE, maxBuffer: 16 * 1024 * 1024 });
    } catch (erreur) {
      rmSync(dossier, { recursive: true, force: true });
      const { stderr = '' } = erreur as Echec;
      const ligne = stderr.split('\n').find((texte) => /error|erreur|\*\*\*/i.test(texte));
      throw new Error(`ton projet ne compile pas${ligne ? ` : ${ligne.trim()}` : ''}`, { cause: erreur });
    }
    this.copie = { dossier, empreinte };
    return dossier;
  }
}
