import type { Interrupteur } from '../../reglages.ts';

export type IdOption = Interrupteur | 'theme' | 'icones' | 'projet';
export type IdChamp = 'login' | 'email';

export interface Option {
  id: IdOption;
  titre: string;
  /** Ce que ça fait, en une ou deux phrases. */
  texte: string;
}

export interface Champ {
  id: IdChamp;
  titre: string;
  /** Ce qui est accepté. Ces textes finissent dans un commentaire C. */
  forme: RegExp;
  /** Affiché quand la forme est mauvaise. */
  refus: string;
}

export interface Groupe {
  titre: string;
  options: Option[];
  champs?: Champ[];
}

/** Le contenu de la page. Pour ajouter un réglage : ici, dans `Interrupteur` et dans package.json. */
export const GROUPES: readonly Groupe[] = [
  {
    titre: 'Ce projet',
    options: [
      { id: 'projet', titre: 'tdf dans ce projet', texte: 'Coupé, tdf ne teste, ne souligne et ne modifie plus rien ici. Tes autres projets gardent leurs réglages.' },
    ],
  },
  {
    titre: 'Ambiance',
    options: [
      { id: 'theme', titre: 'Mode nuit', texte: 'Le thème « Nuit des fous » : les couleurs du menu de tdf dans tout VS Code. Quand tu le coupes, tu retrouves ton thème d\'avant.' },
      { id: 'icones', titre: 'Icônes en pixels', texte: 'Des petites icônes rétro devant tes fichiers, à la place de celles de VS Code.' },
    ],
  },
  {
    titre: 'Pendant que tu codes',
    options: [
      { id: 'watch', titre: 'Mode watch', texte: 'Tu enregistres une fonction de ta Libft, elle est retestée toute seule. Si tu enregistres encore, le test en cours s\'arrête et repart avec ton nouveau code.' },
      { id: 'boutons', titre: 'Boutons au-dessus des fonctions', texte: 'L\'état du test et « Relancer », juste au-dessus de ta fonction.' },
      { id: 'survol', titre: 'Fiche au survol', texte: 'Passe la souris sur une fonction : ce que demande le sujet, les fonctions autorisées et les cas qui échouent.' },
      { id: 'alertes', titre: 'Alerte « Cassé »', texte: 'Un message quand une fonction qui marchait ne marche plus.' },
    ],
  },
  {
    titre: 'Vérifications',
    options: [
      { id: 'norminette', titre: 'Norminette', texte: 'Souligne les erreurs de norme à l\'ouverture du projet et à chaque enregistrement. Coupée, la norme n\'est plus vérifiée dans « Prêt à rendre ? ».' },
      { id: 'relecture', titre: 'Fonctions interdites et prototypes', texte: 'Les souligne pendant que tu écris. Coupé, « Prêt à rendre ? » les vérifie quand même.' },
      { id: 'fichiersEnTrop', titre: 'Fichiers en trop', texte: 'Met en rouge dans l\'explorateur ce qu\'il ne faut pas rendre. Coupé, « Prêt à rendre ? » les vérifie quand même.' },
    ],
  },
  {
    titre: 'Header 42',
    options: [
      { id: 'header42', titre: 'Header automatique', texte: 'Ajoute le header 42 à tes nouveaux fichiers et met la date à jour quand tu enregistres.' },
    ],
    champs: [
      { id: 'login', titre: 'Login', forme: /^[\w-]*$/, refus: 'Juste ton login : des lettres, des chiffres ou un tiret.' },
      { id: 'email', titre: 'Mail', forme: /^([\w.+-]+@[\w.-]+)?$/, refus: 'Il faut une adresse mail complète.' },
    ],
  },
  {
    titre: 'Le testeur',
    options: [
      { id: 'miseAJourAuto', titre: 'Mise à jour automatique', texte: 'Met tdf à jour une fois par jour, si c\'est l\'extension qui l\'a installé. Un tdf que tu as cloné toi-même n\'est jamais modifié.' },
    ],
  },
];

export const ACTIONS = {
  'tdf.ouvrirTesteur': 'Ouvrir tdf',
  'tdf.mettreAJour': 'Mettre tdf à jour',
  'tdf.installerNorminette': 'Installer ou mettre à jour la norminette',
  'tdf.voirJournal': 'Voir le journal',
} as const;

export interface EtatDesReglages {
  options: Record<IdOption, boolean>;
  /** Le projet ouvert. Sans lui, « Ce projet » n'apparaît pas. */
  projet?: { nom: string; actif: boolean };
  champs: Record<IdChamp, string>;
  /** Ce qui sera utilisé si le champ reste vide. */
  trouves: Partial<Record<IdChamp, string>>;
  /** Une phrase par outil : version de tdf, norminette. */
  infos: string[];
}

/** Ce que la page envoie. Elle est à nous, mais on vérifie quand même avant de changer un réglage. */
export type Demande =
  | { type: 'pret' }
  | { type: 'basculer'; id: IdOption }
  | { type: 'ecrire'; id: IdChamp; valeur: string }
  | { type: 'lancer'; commande: keyof typeof ACTIONS };

export function lireDemande(recu: unknown): Demande | undefined {
  const { type, id, valeur, commande } = (recu ?? {}) as Record<string, unknown>;
  switch (type) {
    case 'pret':
      return { type };
    case 'basculer': {
      const option = GROUPES.flatMap(({ options }) => options).find((connue) => connue.id === id);
      return option && { type, id: option.id };
    }
    case 'ecrire': {
      const champ = GROUPES.flatMap(({ champs }) => champs ?? []).find((connu) => connu.id === id);
      const texte = typeof valeur === 'string' ? valeur.trim() : undefined;
      return champ && texte !== undefined && champ.forme.test(texte) ? { type, id: champ.id, valeur: texte } : undefined;
    }
    case 'lancer':
      return typeof commande === 'string' && Object.hasOwn(ACTIONS, commande) ? { type, commande: commande as keyof typeof ACTIONS } : undefined;
    default:
      return undefined;
  }
}
