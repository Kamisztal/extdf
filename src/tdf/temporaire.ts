import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PREFIXE = 'tdf-vscode-';
const JOUR = 24 * 60 * 60 * 1000;
let menageFait = false;

/** Les dossiers laissés par un VS Code fermé de force. Ceux des autres comptes de l'ordinateur ne sont pas touchés. */
export function menage(parent: string, maintenant = Date.now()): void {
  for (const nom of readdirSync(parent).filter((entree) => entree.startsWith(PREFIXE))) {
    const dossier = join(parent, nom);
    try {
      const { mtimeMs, uid } = statSync(dossier);
      if (uid === process.getuid?.() && maintenant - mtimeMs > JOUR) {
        rmSync(dossier, { recursive: true, force: true });
      }
    } catch {
      // Déjà parti.
    }
  }
}

/** Un dossier jetable. Celui qui le demande l'efface après usage. */
export function dossierTemporaire(nom = ''): string {
  if (!menageFait) {
    menageFait = true;
    menage(tmpdir());
  }
  return mkdtempSync(join(tmpdir(), PREFIXE + nom));
}
