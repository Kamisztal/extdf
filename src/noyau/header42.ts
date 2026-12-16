/** Le header de 42 : onze lignes de 80 colonnes, avec le logo à droite. */

export interface Identite {
  login: string;
  mail: string;
}

export interface Header extends Identite {
  fichier: string;
  cree: string;
  creePar: string;
  modifie: string;
  modifiePar: string;
}

const LARGEUR = 80;
const MARGE = 5;
export const LIGNES_DU_HEADER = 11;

const LOGO = [
  '        :::      ::::::::',
  '      :+:      :+:    :+:',
  '    +:+ +:+         +:+  ',
  '  +#+  +:+       +#+     ',
  '+#+#+#+#+#+   +#+        ',
  '     #+#    #+#          ',
  '    ###   ########.fr    ',
];

interface Style {
  debut: string;
  fin: string;
}

function styleDe(fichier: string): Style | undefined {
  if (/\.[ch]$/.test(fichier)) {
    return { debut: '/*', fin: '*/' };
  }
  return fichier === 'Makefile' ? { debut: '#', fin: '#' } : undefined;
}

/** Vrai pour les fichiers qui portent un header : .c, .h et Makefile. */
export function porteUnHeader(fichier: string): boolean {
  return styleDe(fichier) !== undefined;
}

function ligne({ debut, fin }: Style, gauche: string, droite: string): string {
  // Comme les plugins de 42 : un mail trop long est coupé pour garder deux espaces avant le logo.
  const place = LARGEUR - 2 * MARGE - droite.length;
  return debut.padEnd(MARGE) + gauche.slice(0, place).padEnd(place) + droite + fin.padStart(MARGE);
}

export function ecrireHeader({ fichier, login, mail, cree, creePar, modifie, modifiePar }: Header): string {
  const style = styleDe(fichier)!;
  const bord = `${style.debut} ${'*'.repeat(LARGEUR - 2 * style.debut.length - 2)} ${style.fin}`;
  const gauche = ['', fichier, '', couper(`By: ${login} <${mail}>`), '', `Created: ${cree} by ${creePar}`, `Updated: ${modifie} by ${modifiePar}`];
  const vide = ligne(style, '', '');
  return [bord, vide, ...LOGO.map((logo, i) => ligne(style, gauche[i]!, logo)), vide, bord].join('\n');
}

/** Place du nom et du mail dans les headers de 42 : au-delà, le mail est coupé. */
const LARGEUR_AUTEUR = 43;

function couper(auteur: string): string {
  return auteur.slice(0, LARGEUR_AUTEUR);
}

function deuxChiffres(nombre: number): string {
  return String(nombre).padStart(2, '0');
}

/** 2026/12/15 19:04:00, à l'heure de l'ordinateur. */
export function dateDeHeader(date: Date): string {
  const jour = [date.getFullYear(), deuxChiffres(date.getMonth() + 1), deuxChiffres(date.getDate())].join('/');
  return `${jour} ${[date.getHours(), date.getMinutes(), date.getSeconds()].map(deuxChiffres).join(':')}`;
}

/** Le header en tête de ce texte, ou undefined. */
export function lireHeader(texte: string): Header | undefined {
  const lignes = texte.split(/\r?\n/, LIGNES_DU_HEADER);
  const champ = (numero: number, forme: RegExp) => forme.exec(lignes[numero - 1] ?? '')?.groups;
  const nom = champ(4, /^(?:\/\*|#)\s+(?<fichier>\S+)\s+:\+:/);
  const auteur = champ(6, /By: (?<login>\S+) <(?<mail>[^>\s]*)>?/);
  const creation = champ(8, /Created: (?<date>\S+ \S+) by (?<login>\S+)/);
  const modification = champ(9, /Updated: (?<date>\S+ \S+) by (?<login>\S+)/);
  if (!nom || !auteur || !creation || !modification) {
    return undefined;
  }
  return {
    fichier: nom.fichier!,
    login: auteur.login!,
    mail: auteur.mail!,
    cree: creation.date!,
    creePar: creation.login!,
    modifie: modification.date!,
    modifiePar: modification.login!,
  };
}

/** Le header remis à jour : nom du fichier, date et auteur de la modification. Le reste ne bouge pas. */
export function actualiserHeader(texte: string, fichier: string, login: string, date: Date): string | undefined {
  const style = styleDe(fichier);
  if (!style || !lireHeader(texte)) {
    return undefined;
  }
  const lignes = texte.split('\n', LIGNES_DU_HEADER);
  lignes[3] = ligne(style, fichier, LOGO[1]!);
  lignes[8] = ligne(style, `Updated: ${dateDeHeader(date)} by ${login}`, LOGO[6]!);
  return lignes.join('\n');
}

export function nouveauHeader(fichier: string, { login, mail }: Identite, date: Date): string {
  const maintenant = dateDeHeader(date);
  return ecrireHeader({ fichier, login, mail, cree: maintenant, creePar: login, modifie: maintenant, modifiePar: login });
}

/** L'inverse de `dateDeHeader`. Une date illisible compte comme très ancienne. */
export function lireDate(texte: string): Date {
  const [annee = 1970, mois = 1, jour = 1, heure = 0, minute = 0, seconde = 0] = texte.split(/\D+/).map(Number);
  return new Date(annee, mois - 1, jour, heure, minute, seconde);
}

/** Qui écrit dans ce projet ? */
export interface Auteur {
  identite?: Identite;
  /** Vrai s'il faut laisser les headers tranquilles : c'est le projet de quelqu'un d'autre. */
  chezUnAutre: boolean;
  /** Projet à plusieurs et rien ne dit qui tu es : les logins parmi lesquels choisir. */
  doute: string[];
}

/**
 * `moi` : le login réglé, ou celui de la session à l'école. Sans lui, un projet écrit par une seule
 * personne donne la réponse. À plusieurs, on ne devine pas : ce serait signer avec le login du binôme.
 */
export function trouverAuteur(moi: Identite | undefined, headers: readonly Header[]): Auteur {
  const logins = [...new Set(headers.map(({ login }) => login))];
  if (moi) {
    const present = headers.some(({ login, creePar, modifiePar }) => [login, creePar, modifiePar].includes(moi.login));
    return { identite: moi, chezUnAutre: headers.length > 0 && !present, doute: [] };
  }
  const [seul] = headers;
  return logins.length > 1 || !seul
    ? { chezUnAutre: false, doute: logins }
    : { identite: { login: seul.login, mail: seul.mail }, chezUnAutre: false, doute: [] };
}
