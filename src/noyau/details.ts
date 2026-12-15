/** Un endroit du code de l'étudiant cité par tdf. Les numéros commencent à 1, comme dans le compilateur. */
export interface Position {
  /** Nom du fichier, sans son dossier. */
  fichier: string;
  ligne: number;
}

export interface Comparatif {
  attendu: string;
  obtenu: string;
}

// « ft_atoi.c:34:18: runtime error » ou « à ft_strlen.c:12 (ft_strlen) ».
const ENDROIT = /(?:^|[\s(])((?:[^\s():]*\/)?([\w.-]+\.[ch])):(\d+)/;

// Dans ces dossiers, c'est tdf qui parle de ses propres tests.
const FICHIER_DE_TDF = /\/modules\/|^tdf_/;

/** Première ligne de code citée par tdf : pour un plantage, c'est là qu'il a lieu. */
export function trouverPosition(details: string[]): Position | undefined {
  for (const detail of details) {
    const [, chemin = '', fichier = '', ligne] = ENDROIT.exec(detail) ?? [];
    if (fichier && !FICHIER_DE_TDF.test(chemin)) {
      return { fichier, ligne: Number(ligne) };
    }
  }
  return undefined;
}

const FORMES: RegExp[] = [
  // libft : itoa(0) = "1", attendu "0" · strlcpy(…) : dst="ab" attendu "abc" · … renvoie 3, attendu 4
  /(?: = | renvoie | position |dst=|reçu )(?<obtenu>"[^"]*"|[^\s",]+)(?: \(\d+ octets\))?,? attendu (?<attendu>"[^"]*"|[^\s",]+)/,
  // libft : 2 mots seulement, attendu 3 · del appelée 9 fois, attendu 10
  /(?<obtenu>\d+) (?:mots seulement|octets écrits|fois), attendu (?<attendu>\d+)/,
  // printf, sur deux lignes : attendu : "0"  ret=1 puis obtenu  : "u"  ret=1
  /^attendu\s*: (?<attendu>.+)\nobtenu\s*: (?<obtenu>.+)$/m,
  // push_swap : attendu : Error sur la sortie d'erreur · reçu sur la sortie standard : sa\n
  /attendu[^:·]*: (?<attendu>.+?) · reçu[^:]*: (?<obtenu>.+)$/,
  // gnl : ligne 2 : attendu "b", reçu NULL
  /attendu (?<attendu>.+?), reçu (?<obtenu>.+)$/,
];

/** Ce que tdf attendait et ce qu'il a reçu, seulement quand son message donne vraiment les deux. */
export function comparatif(detail: string): Comparatif | undefined {
  for (const forme of FORMES) {
    const groupes = forme.exec(detail)?.groups;
    if (groupes?.attendu !== undefined && groupes.obtenu !== undefined) {
      return { attendu: groupes.attendu.trim(), obtenu: groupes.obtenu.trim() };
    }
  }
  return undefined;
}
