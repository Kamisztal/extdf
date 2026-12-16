import { accessSync, constants } from 'node:fs';
import { delimiter, join } from 'node:path';

/** Ce que tdf demande pour compiler et lancer les tests. */
const OUTILS = ['bash', 'cc', 'make', 'git'];

function present(outil: string, chemins: string[]): boolean {
  return chemins.some((chemin) => {
    try {
      accessSync(join(chemin, outil), constants.X_OK);
      return true;
    } catch {
      return false;
    }
  });
}

/** Ce qui empêche tdf de marcher sur cet ordinateur, en une phrase avec la solution. undefined : tout est là. */
export function empechement(env: NodeJS.ProcessEnv = process.env, systeme: NodeJS.Platform = process.platform): string | undefined {
  const manquants = OUTILS.filter((outil) => !present(outil, (env.PATH ?? '').split(delimiter).filter(Boolean)));
  if (manquants.length === 0) {
    return undefined;
  }
  if (env.FLATPAK_ID) {
    return 'VS Code est installé avec Flatpak : il ne voit pas les outils de ton ordinateur (cc, make...). Installe plutôt le paquet .deb ou .rpm du site de VS Code.';
  }
  const solution = systeme === 'darwin'
    ? 'Dans un terminal : xcode-select --install'
    : 'Sur Ubuntu ou Debian : sudo apt install build-essential git';
  return `Il manque ${manquants.join(', ')} pour lancer tdf. ${solution}`;
}
