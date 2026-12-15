import { unwatchFile, watchFile } from 'node:fs';

/**
 * Prévient quand un des fichiers change, apparaît ou disparaît.
 * watchFile interroge le disque : il marche aussi quand le fichier n'existe pas encore
 * et sur les dossiers personnels en réseau, comme à 42.
 */
export function surveiller(fichiers: string[], surChangement: () => void, intervalle = 2000): { dispose(): void } {
  for (const fichier of fichiers) {
    watchFile(fichier, { interval: intervalle, persistent: false }, surChangement);
  }
  return {
    dispose: () => {
      for (const fichier of fichiers) {
        unwatchFile(fichier, surChangement);
      }
    },
  };
}
