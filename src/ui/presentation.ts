import { absents, echecs, renduACorriger, toutTeste, type Bilan, type Test } from '../noyau/bilan.ts';
import { FONCTIONS_LIBFT } from '../noyau/libft.ts';
import { NOMS, type Projet } from '../noyau/projet.ts';
import { enChantier, type Score } from '../tdf/depot.ts';

/** Tout ce que la barre d'état a besoin de savoir. Aucune dépendance à VS Code : testable seul. */
export interface Etat {
  projet: Projet;
  testeurInstalle: boolean;
  installation: boolean;
  /** Présent pendant que les tests tournent. `fonctions` : la sélection, ou undefined pour tout. */
  enCours?: { faits: number; fonctions?: string[] };
  score?: Score;
  /** Le code a été modifié après le dernier test. */
  perime: boolean;
  /** Libft : le mode watch est-il actif ? undefined quand il n'existe pas pour ce projet. */
  watch?: boolean;
}

export type Couleur = 'reussi' | 'echec' | 'accent' | 'aucune';
export type Commande = 'tdf.installer' | 'tdf.lancerTests' | 'tdf.arreterTests';

export interface Presentation {
  texte: string;
  couleur: Couleur;
  /** Markdown. */
  infobulle: string;
  commande?: Commande;
}

const FOU = '🃏';
const MAX_ECHECS = 8;
const MAX_DETAIL = 140;

/** Les messages de tdf citent du code C : on neutralise tout ce que Markdown interpréterait. */
export function echapper(texte: string): string {
  return texte.replace(/[\\`*_{}[\]()#+\-.!|<>~$&]/g, '\\$&').replace(/\s+/g, ' ');
}

function couper(texte: string): string {
  return texte.length > MAX_DETAIL ? `${texte.slice(0, MAX_DETAIL - 1)}…` : texte;
}

function listeCourte(noms: string[]): string {
  const visibles = noms.slice(0, MAX_ECHECS).map(echapper).join(', ');
  const reste = noms.length - MAX_ECHECS;
  return reste > 0 ? `${visibles} et ${reste} de plus` : visibles;
}

function ligneEchec(echec: Test): string {
  const detail = echec.fauteDuTesteur
    ? 'le fichier de tests de tdf ne compile pas sur cette machine : ton code n\'a pas été testé'
    : echec.details[0];
  return `- **${echec.type}** ${echapper(echec.nom)}${detail ? ` · ${echapper(couper(detail))}` : ''}`;
}

export function toutEstPropre(bilan: Bilan): boolean {
  return bilan.total > 0 && bilan.ok === bilan.total && renduACorriger(bilan).length === 0 && !bilan.incomplet;
}

function quand(date: Date): string {
  return date.toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

function blocsDuScore({ bilan, date, evolution }: Score, perime: boolean): string[] {
  const blocs: string[] = [];
  const rouges = echecs(bilan);
  const pasEcrites = absents(bilan);
  const rendu = renduACorriger(bilan);

  if (bilan.incomplet) {
    blocs.push('tdf n\'a pas pu lancer ses tests sur cette machine. Le détail est dans le journal.');
  } else if (toutEstPropre(bilan)) {
    blocs.push('**Tout est propre.**');
  } else if (rouges.length > 0) {
    blocs.push('Corrige les rouges d\'abord.');
  }
  if (rouges.length > 0) {
    const lignes = rouges.slice(0, MAX_ECHECS).map(ligneEchec);
    const reste = rouges.length - MAX_ECHECS;
    blocs.push([...lignes, ...(reste > 0 ? [`- … et ${reste} de plus`] : [])].join('\n'));
  }
  if (pasEcrites.length > 0) {
    blocs.push(`Pas encore écrites : ${listeCourte(pasEcrites)}`);
  }
  if (rendu.length > 0) {
    blocs.push(`Rendu à corriger :\n${rendu.slice(0, MAX_ECHECS).map((r) => `- ${echapper(couper(r))}`).join('\n')}`);
  }
  if (!bilan.incomplet && !toutTeste(bilan)) {
    blocs.push('Seules quelques fonctions ont été testées pour l\'instant.');
  }
  if (evolution?.repares.length) {
    blocs.push(`Réparé depuis la dernière fois : ${listeCourte(evolution.repares)}`);
  }
  if (evolution?.casses.length) {
    blocs.push(`Cassé depuis la dernière fois : ${listeCourte(evolution.casses)}`);
  }
  blocs.push(`Testé le ${quand(date)}${perime ? ' · **ton code a changé depuis**' : ''}`);
  return blocs;
}

function texteEnCours({ projet }: Etat, { faits, fonctions }: NonNullable<Etat['enCours']>): string {
  if (fonctions?.length === 1) {
    return fonctions.join('');
  }
  const nom = NOMS[projet.module];
  return projet.module === 'libft' ? `${nom} ${faits}/${(fonctions ?? FONCTIONS_LIBFT).length}` : nom;
}

/** Le bas de l'infobulle : ce qui n'a pas besoin d'un bouton à lui dans la barre d'état. */
function raccourcis({ watch }: Etat): string {
  return [
    ...(watch === undefined ? [] : [`[${watch ? '$(eye) Watch actif' : '$(eye-closed) Watch coupé'}](command:tdf.basculerWatch)`]),
    '[$(settings-gear) Réglages](command:tdf.reglages)',
  ].join(' \u00a0·\u00a0 ');
}

/** Rouge seulement si quelque chose qui marchait est cassé : un projet qui débute n'est pas en faute. */
function aRegresse(score: Score): boolean {
  return score.bilan.module === 'libft'
    ? echecs(score.bilan).some((test) => !test.fauteDuTesteur && !enChantier(score, test))
    : (score.evolution?.casses.length ?? 0) > 0;
}

export function presenter(etat: Etat): Presentation {
  const nom = NOMS[etat.projet.module];
  const titre = `**${FOU} Le testeur des fous · ${echapper(nom)}**`;
  const bulle = (...blocs: string[]) => [titre, ...blocs, ...(etat.testeurInstalle && !etat.enCours ? ['---', raccourcis(etat)] : [])].join('\n\n');

  if (etat.installation) {
    return { texte: '$(sync~spin) Installation de tdf', couleur: 'accent', infobulle: bulle('Téléchargement depuis GitHub...') };
  }
  if (etat.enCours) {
    return {
      texte: `$(sync~spin) ${texteEnCours(etat, etat.enCours)}`,
      couleur: 'accent',
      infobulle: bulle('Tests en cours...', '_Clic : arrêter les tests_'),
      commande: 'tdf.arreterTests',
    };
  }

  const suite = etat.testeurInstalle ? '_Clic : lancer les tests_' : '_Clic : installer le testeur_';
  const commande = etat.testeurInstalle ? 'tdf.lancerTests' : 'tdf.installer';

  if (!etat.score) {
    return etat.testeurInstalle
      ? { texte: `${FOU} ${nom} · à tester`, couleur: 'aucune', infobulle: bulle('Pas encore testé.', suite), commande }
      : { texte: `${FOU} Installer tdf`, couleur: 'aucune', infobulle: bulle('Le testeur n\'est pas installé.', suite), commande };
  }

  const { bilan } = etat.score;
  const score = bilan.incomplet ? 'tests impossibles' : `${bilan.ok}/${bilan.total}`;
  let couleur: Couleur = bilan.ok === bilan.total && !bilan.incomplet ? 'reussi' : 'echec';
  if (etat.perime || (couleur === 'echec' && !bilan.incomplet && !aRegresse(etat.score))) {
    couleur = 'aucune';
  }
  return {
    texte: `${FOU} ${nom} ${score}${etat.perime ? ' $(history)' : ''}`,
    couleur,
    infobulle: bulle(...blocsDuScore(etat.score, etat.perime), suite),
    commande,
  };
}
