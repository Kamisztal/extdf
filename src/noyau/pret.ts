import { basename } from 'node:path';
import { absents, echecs, toutTeste, type Bilan, type Controle, type Test } from './bilan.ts';
import type { Definition } from './code.ts';
import { trouverPosition } from './details.ts';
import { expliquer, type Parasite } from './fichiers.ts';
import type { Module } from './projet.ts';
import type { Remarque } from './relecture.ts';

/** « Prêt à rendre ? » : rassemble tout ce que l'extension sait du projet en une liste à cocher. */

export interface Constat {
  titre: string;
  detail: string;
  /** Une note n'empêche pas de rendre. */
  etat: 'ko' | 'note';
  /** Où aller d'un clic. */
  lieu?: Definition;
}

export interface Rubrique {
  titre: string;
  /** « inconnu » : pas encore vérifié, ou le code a changé depuis. */
  etat: 'ok' | 'ko' | 'note' | 'inconnu';
  resume: string;
  constats: Constat[];
  /** Commande à lancer d'un clic sur la rubrique. */
  commande?: string;
}

export interface Pret {
  rubriques: Rubrique[];
  verdict: 'pret' | 'a corriger' | 'a verifier';
  aCorriger: number;
  /** Faux tant qu'il reste des fonctions à écrire : rien ne presse. */
  toutEcrit: boolean;
  /** Faux : les fuites restent à chercher ailleurs, même si tout le reste est bon. */
  fuitesVerifiees: boolean;
}

export interface Dossier {
  module: Module;
  bilan: Bilan | undefined;
  /** Le code a changé depuis le dernier test. */
  perime: boolean;
  /** Où est écrite une fonction, ou la ligne qu'un échec accuse. */
  situer: (test: Test) => Definition | undefined;
  /** Chemin complet d'un fichier du projet cité par tdf. */
  trouver: (fichier: string) => string | undefined;
  /** Erreurs de norme par fichier, ou pourquoi on ne sait pas. */
  /** Faux quand tdf n'a pas pu chercher les fuites sur cette machine. */
  fuitesVerifiees: boolean;
  norme: ReadonlyMap<string, { nombre: number; ligne: number }> | 'absente' | 'coupée';
  remarques: Remarque[];
  parasites: Parasite[];
  /** Fichiers attendus, mais pas encore dans git. */
  oublies: string[];
  git: { nonCommites: string[]; nonPousses: number | undefined } | undefined;
  racine: string;
}

/** Dans gnl et push_swap, ces sections de tdf parlent du rendu, pas du programme. */
const SECTIONS_DE_RENDU = /^(rendu|submission|compilation|build|makefile)/i;

/** Ce que l'extension vérifie elle-même, en direct : inutile de le montrer deux fois. */
const DEJA_VU = /norminette|parasite|garbage|hors git|outside git/i;

function pluriel(nombre: number, mot: string): string {
  return `${nombre} ${mot}${nombre > 1 ? 's' : ''}`;
}

function rubrique(titre: string, constats: Constat[], bon: string, inconnu?: string): Rubrique {
  const ko = constats.filter(({ etat }) => etat === 'ko').length;
  if (ko > 0) {
    return { titre, etat: 'ko', resume: `${ko} à corriger`, constats };
  }
  if (inconnu) {
    return { titre, etat: 'inconnu', resume: inconnu, constats };
  }
  return constats.length > 0
    ? { titre, etat: 'note', resume: pluriel(constats.length, 'remarque'), constats }
    : { titre, etat: 'ok', resume: bon, constats };
}

function estDuRendu(test: Test): boolean {
  return SECTIONS_DE_RENDU.test(test.section);
}

/** Les contrôles de rendu de tdf, où qu'il les range selon le projet. */
function controlesDeTdf(bilan: Bilan): Controle[] {
  const parmiLesTests = bilan.tests.filter(estDuRendu).map(({ nom, etat, details }): Controle => ({
    titre: nom,
    detail: details.join(' '),
    etat: etat === 'reussi' ? 'ok' : 'ko',
  }));
  return [...bilan.controles, ...parmiLesTests].filter(({ titre }) => !DEJA_VU.test(titre));
}

type Theme = 'makefile' | 'code' | 'fichiers';

const PARLE_DU_CODE = /\.[ch]:\d|prototype|static|globale?|garde|guard|includes? |fonctions? externes?|external functions|viennent de la libc|come from the libc/i;

function theme({ titre }: Controle): Theme {
  if (/makefile|libft\.a/i.test(titre)) {
    return 'makefile';
  }
  if (/README|à la racine|at the root/i.test(titre)) {
    return 'fichiers';
  }
  return PARLE_DU_CODE.test(titre) ? 'code' : 'makefile';
}

function tests({ bilan, perime, situer, fuitesVerifiees }: Dossier): Rubrique {
  const titre = 'Tests';
  if (!bilan) {
    return rubrique(titre, [], '', 'pas encore lancés');
  }
  if (bilan.incomplet) {
    return rubrique(titre, [], '', 'impossibles sur cette machine');
  }
  const duProgramme = bilan.tests.filter((test) => !estDuRendu(test));
  const rates = echecs({ ...bilan, tests: duProgramme });
  const constats: Constat[] = [
    ...rates.map((test): Constat => ({
      titre: test.nom,
      detail: test.fauteDuTesteur ? 'pas testable sur cette machine' : `${test.type} · ${test.details[0] ?? ''}`,
      etat: test.fauteDuTesteur ? 'note' : 'ko',
      lieu: situer(test),
    })),
    ...(fuitesVerifiees ? [] : [{ titre: 'fuites non vérifiées', detail: 'impossible sur cette machine', etat: 'note' } satisfies Constat]),
    ...absents(bilan).map((nom): Constat => ({ titre: nom, detail: 'pas encore écrite', etat: 'ko' })),
  ];
  const inconnu = perime ? 'ton code a changé depuis' : toutTeste(bilan) ? undefined : 'pas tous lancés';
  return rubrique(titre, constats, `${duProgramme.length}/${duProgramme.length}`, inconnu);
}

function norme({ norme: erreurs, parasites, racine }: Dossier): Rubrique {
  if (typeof erreurs === 'string') {
    return erreurs === 'coupée'
      ? rubrique('Norme', [], '', 'norminette coupée dans les réglages')
      : { ...rubrique('Norme', [], '', 'norminette absente · clique pour l\'installer'), commande: 'tdf.installerNorminette' };
  }
  // Un fichier en trop ne sera pas rendu : sa norme ne compte pas.
  const ignores = new Set(parasites.filter(({ aCompiler }) => !aCompiler).map(({ chemin }) => `${racine}/${chemin}`));
  const constats = [...erreurs].filter(([chemin]) => !ignores.has(chemin)).map(([chemin, { nombre, ligne }]): Constat => ({
    titre: basename(chemin),
    detail: pluriel(nombre, 'erreur'),
    etat: 'ko',
    lieu: { chemin, ligne },
  }));
  return rubrique('Norme', constats, 'aucune erreur');
}

function enConstats(controles: Controle[], { trouver }: Dossier): Constat[] {
  return controles.flatMap(({ titre, detail, etat }): Constat[] => {
    if (etat === 'ok') {
      return [];
    }
    const position = trouverPosition([titre, detail]);
    const fichier = position?.fichier ?? /\b(?:Makefile|README\.md|[\w-]+\.[ch])(?!\w)/.exec(`${titre} ${detail}`)?.[0];
    const chemin = fichier && trouver(fichier);
    return [{ titre, detail, etat, lieu: chemin ? { chemin, ligne: (position?.ligne ?? 1) - 1 } : undefined }];
  });
}

function code(controles: Controle[], dossier: Dossier): Rubrique {
  const { remarques } = dossier;
  const interdites = remarques.some(({ genre }) => genre === 'interdite');
  const constats = remarques.map(({ chemin, ligne, message, nom, genre }): Constat => ({
    titre: genre === 'interdite' ? `${nom} interdit` : `prototype de ${nom}`,
    detail: `${basename(chemin)} ligne ${ligne + 1}${genre === 'prototype' ? ` · ${message.split('\n').slice(1).join(' · ') || message}` : ''}`,
    etat: 'ko',
    lieu: { chemin, ligne },
  }));
  // tdf voit les mêmes fautes après compilation. On ne garde que ce que la relecture a manqué.
  const autres = controles.filter(({ titre }) =>
    !(interdites && /libc|extern/i.test(titre)) && !remarques.some(({ nom, genre }) => genre === 'prototype' && titre.includes(nom)));
  return rubrique('Code', [...constats, ...enConstats(autres, dossier)], 'fonctions et prototypes autorisés');
}

function fichiers(controles: Controle[], dossier: Dossier): Rubrique {
  const { parasites, oublies, git, racine } = dossier;
  const constats: Constat[] = [
    ...parasites.map((parasite): Constat => ({
      titre: parasite.chemin,
      detail: expliquer(parasite),
      etat: parasite.suivi ? 'ko' : 'note',
      lieu: { chemin: `${racine}/${parasite.chemin}`, ligne: 0 },
    })),
    ...oublies.map((chemin): Constat => ({
      titre: chemin, detail: 'pas encore dans git', etat: 'note', lieu: { chemin: `${racine}/${chemin}`, ligne: 0 },
    })),
    ...enConstats(controles, dossier),
  ];
  if (git?.nonCommites.length) {
    constats.push({ titre: `${pluriel(git.nonCommites.length, 'fichier')} à commiter`, detail: git.nonCommites.slice(0, 5).join(', '), etat: 'note' });
  }
  if (git?.nonPousses) {
    constats.push({ titre: `${pluriel(git.nonPousses, 'commit')} à pousser`, detail: 'la correction ne verra que ce qui est poussé', etat: 'note' });
  }
  return rubrique('Fichiers', constats, 'rien en trop');
}

export function preparer(dossier: Dossier): Pret {
  const { bilan, perime } = dossier;
  const controles = bilan ? controlesDeTdf(bilan) : [];
  const du = (choix: Theme) => controles.filter((controle) => theme(controle) === choix);
  const makefile = du('makefile');
  // get_next_line se rend sans Makefile : ce que tdf vérifie en compilant concerne le code.
  const sansMakefile = dossier.module === 'gnl';
  const inconnu = makefile.length === 0 ? 'pas encore vérifié' : perime ? 'ton code a changé depuis' : undefined;
  const rubriques = [
    tests(dossier),
    norme(dossier),
    ...(sansMakefile ? [] : [rubrique('Makefile', enConstats(makefile, dossier), 'règles, flags et relink', inconnu)]),
    code([...du('code'), ...(sansMakefile ? makefile : [])], dossier),
    fichiers(du('fichiers'), dossier),
  ];
  const aCorriger = rubriques.flatMap(({ constats }) => constats).filter(({ etat }) => etat === 'ko').length;
  const incertain = rubriques.some(({ etat }) => etat === 'inconnu');
  const toutEcrit = dossier.bilan !== undefined && absents(dossier.bilan).length === 0;
  return { rubriques, aCorriger, toutEcrit, fuitesVerifiees: dossier.fuitesVerifiees, verdict: aCorriger > 0 ? 'a corriger' : incertain ? 'a verifier' : 'pret' };
}
