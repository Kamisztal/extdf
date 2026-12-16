/** Les séquences que tdf écrit pour un terminal : couleurs, gras, effacement de ligne. */
const SEQUENCES = /\x1b\[[0-?]*[ -/]*[@-~]/g;

export interface Decoupeur {
  /** Reçoit la sortie par morceaux, coupés n'importe où. */
  ajouter(morceau: string): void;
  /** À la fin : écrit la dernière ligne, même sans retour à la ligne. */
  vider(): void;
}

/** Rend la sortie de tdf lisible dans le journal : des lignes entières et sans couleurs. */
export function enLignes(ecrire: (ligne: string) => void): Decoupeur {
  let reste = '';
  return {
    ajouter(morceau) {
      const lignes = (reste + morceau).split(/\r?\n/);
      reste = lignes.pop() ?? '';
      lignes.forEach((ligne) => ecrire(ligne.replace(SEQUENCES, '')));
    },
    vider() {
      if (reste) {
        ecrire(reste.replace(SEQUENCES, ''));
        reste = '';
      }
    },
  };
}
