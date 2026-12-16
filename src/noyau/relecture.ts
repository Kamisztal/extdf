import { basename } from 'node:path';
import type { Endroit } from './langageC.ts';
import { NOMS, type Module } from './projet.ts';
import { lirePrototypes, prototypesFaux } from './prototypes.ts';
import { appelsInterdits, AUTORISEES } from './regles.ts';
import { PROTOTYPES } from './sujet.ts';

export interface Source {
  chemin: string;
  contenu: string;
}

/** Une faute vue en lisant le code, sans le compiler ni lancer tdf. */
export interface Remarque extends Endroit {
  chemin: string;
  genre: 'interdite' | 'prototype';
  /** Fonction en cause. */
  nom: string;
  message: string;
}

/** Dans la Libft, chaque fonction écrite doit aussi être déclarée dans libft.h. */
function pasDeclarees(sources: Source[]): Remarque[] {
  const entete = sources.find(({ chemin }) => basename(chemin) === 'libft.h');
  if (!entete) {
    return [];
  }
  const declarees = new Set(lirePrototypes(entete.contenu).map(({ nom }) => nom));
  return sources
    .filter(({ chemin }) => chemin.endsWith('.c'))
    .flatMap(({ chemin, contenu }) =>
      lirePrototypes(contenu)
        .filter(({ nom, definition }) => definition && PROTOTYPES.libft.has(nom) && !declarees.has(nom))
        .map(({ nom, ligne, debut, fin }): Remarque => ({
          chemin, genre: 'prototype', nom, ligne, debut, fin, message: `${nom} n'est pas dans libft.h`,
        })),
    );
}

/** Les remarques d'un fichier ne dépendent que de lui : un fichier relu tel quel n'est pas réanalysé. */
const connues = new WeakMap<Source, { module: Module; remarques: Remarque[] }>();

function relireUn(module: Module, source: Source): Remarque[] {
  const connue = connues.get(source);
  if (connue?.module === module) {
    return connue.remarques;
  }
  const { chemin, contenu } = source;
  const autorisees = AUTORISEES[module].join(', ');
  const remarques = [
    ...appelsInterdits(module, contenu).map((appel): Remarque => ({
      chemin, genre: 'interdite', ...appel, message: `${appel.nom} est interdit dans ${NOMS[module]}. Autorisé : ${autorisees}.`,
    })),
    ...prototypesFaux(contenu, PROTOTYPES[module]).map((faux): Remarque => ({ chemin, genre: 'prototype', ...faux })),
  ];
  connues.set(source, { module, remarques });
  return remarques;
}

/** Relit les fichiers à rendre : fonctions interdites et prototypes différents du sujet. */
export function relire(module: Module, sources: Source[]): Remarque[] {
  const remarques = sources.flatMap((source) => relireUn(module, source));
  return module === 'libft' ? [...remarques, ...pasDeclarees(sources)] : remarques;
}
