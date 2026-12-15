import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { TestContext } from 'node:test';

/** Vraies sorties de tdf 3.9.0 sur macOS, avec des chemins anonymisés. */
export function fixture(nom: string): string {
  return readFileSync(join(import.meta.dirname, 'fixtures', nom), 'utf8');
}

export function dossierTemporaire(t: TestContext): string {
  const dossier = realpathSync(mkdtempSync(join(tmpdir(), 'tdf-test-')));
  t.after(() => rmSync(dossier, { recursive: true, force: true }));
  return dossier;
}

export function ecrire(racine: string, fichiers: Record<string, string>): void {
  for (const [nom, contenu] of Object.entries(fichiers)) {
    const chemin = join(racine, nom);
    mkdirSync(dirname(chemin), { recursive: true });
    writeFileSync(chemin, contenu);
  }
}
