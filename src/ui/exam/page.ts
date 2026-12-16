import type { Correction, Session, Sujet } from '../../noyau/exam.ts';

/** Les boutons du panneau, avec les mots et les couleurs de l'examshell. */
export const ACTIONS = {
  grademe: { texte: 'corriger', couleur: 'vert' },
  status: { texte: 'où j\'en suis', couleur: 'jaune' },
  finish: { texte: 'terminer', couleur: 'rose' },
  corriger: { texte: '', couleur: 'vert' },
  autre: { texte: '', couleur: 'bleu' },
} as const;
export type Action = keyof typeof ACTIONS;

const NOMS: Partial<Record<Action, string>> = { corriger: 'Corriger', autre: 'Un autre exercice' };

export interface EtatDeLExercice {
  nom: string;
  /** « Entraînement Libft · niveau 2 · parcours et bornes » */
  contexte: string;
  sujet: Sujet;
  examen?: Pick<Session, 'mode' | 'niveau' | 'points' | 'debut' | 'fin' | 'echecs' | 'reussis'>;
  correction?: 'en cours' | Correction;
}

export function lireAction(recu: unknown): Action | undefined {
  const { type } = (recu ?? {}) as { type?: unknown };
  return typeof type === 'string' && Object.hasOwn(ACTIONS, type) ? (type as Action) : undefined;
}

function boutons(classe: string, actions: Action[]): string {
  return `
    <nav class="${classe}" hidden>${actions.map((action) => `
      <button type="button" data-action="${action}"><b class="${ACTIONS[action].couleur}">${NOMS[action] ?? action}</b>${ACTIONS[action].texte}</button>`).join('')}
    </nav>`;
}

export const CORPS = `
    <header>
      <p id="suivi" hidden><span id="mode"></span> <span id="cases"></span> <b id="points"></b> <span id="reste"></span></p>
      <h1 id="nom"></h1>
      <p id="contexte"></p>
    </header>
    <dl id="fiche"></dl>
    <pre id="texte"></pre>
    <section id="correction" role="status" hidden>
      <b id="verdict"></b>
      <p id="explication"></p>
      <pre id="detail"></pre>
    </section>${boutons('examen', ['grademe', 'status', 'finish'])}${boutons('entrainement', ['corriger', 'autre'])}`;
