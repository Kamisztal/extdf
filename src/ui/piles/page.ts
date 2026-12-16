import { lireNombres, STRATEGIES, type Strategie } from '../../noyau/piles.ts';

export const TAILLES = [5, 100, 500] as const;

export interface EtatDesPiles {
  enCours: boolean;
  nombres: number[];
  coups: string[];
  strategie: Strategie;
  palier?: string;
  probleme?: string;
}

export type Demande = { type: 'melanger'; taille: number; strategie: Strategie } | { type: 'lancer'; nombres: number[]; strategie: Strategie };

export function lireDemande(recu: unknown): Demande | undefined {
  const { type, taille, texte, strategie } = (recu ?? {}) as Record<string, unknown>;
  const choisie = STRATEGIES.find((connue) => connue === strategie);
  if (choisie === undefined) {
    return undefined;
  }
  if (type === 'melanger') {
    const connue = TAILLES.find((possible) => possible === taille);
    return connue && { type, taille: connue, strategie: choisie };
  }
  const nombres = type === 'lancer' && typeof texte === 'string' ? lireNombres(texte) : undefined;
  return nombres && { type: 'lancer', nombres, strategie: choisie };
}

export const CORPS = `
    <form id="reglages">
      <input id="nombres" type="text" spellcheck="false" autocomplete="off" aria-label="Nombres à trier" placeholder="3 1 2..." title="Tes nombres, puis Entrée">
      <span class="tailles" role="group" aria-label="Nombres au hasard">${TAILLES.map((taille) => `
        <button class="action" type="button" data-taille="${taille}" title="${taille} nombres au hasard">${taille}</button>`).join('')}
      </span>
      <select id="strategie" aria-label="Stratégie">${STRATEGIES.map((strategie) => `
        <option value="${strategie}">${strategie || 'sans option'}</option>`).join('')}
      </select>
    </form>
    <p id="etat" role="status"></p>
    <canvas id="piles" role="img" aria-label="Les piles A et B"></canvas>
    <div id="lecture">
      <button class="action" type="button" id="reculer" title="Un coup en arrière (flèche gauche)">◀</button>
      <button class="action" type="button" id="jouer" title="Lire ou arrêter (Espace)">▶</button>
      <button class="action" type="button" id="avancer" title="Un coup en avant (flèche droite)">▶|</button>
      <input id="position" type="range" min="0" value="0" aria-label="Coup affiché">
      <button class="action" type="button" id="vitesse" title="Vitesse">×1</button>
    </div>
    <p id="coups" aria-hidden="true"></p>`;
