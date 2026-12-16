// Script du visualiseur : il rejoue les coups reçus de l'extension (voir src/ui/piles/).
import { Piles } from './piles.js';

const vscode = acquireVsCodeApi();
const un = (id) => document.getElementById(id);
const toile = un('piles');
const dessin = toile.getContext('2d');
/** À la vitesse ×1, une lecture entière dure environ ce temps, quelle que soit la longueur. */
const DUREE = 15000;
const COUPS_MIN_PAR_SECONDE = 2;
const VITESSES = [1, 2, 4, 0.5];

let piles = new Piles([], []);
let rangs = new Map();
let etat;
let lecture = false;
let vitesse = 0;
let avance = 0;
let derniere = 0;

// ── Dessin ─────────────────────────────────────────────────────

/** Du bleu au violet de tdf, du plus petit au plus grand. */
function couleur(part) {
  const entre = (debut, fin) => Math.round(debut + (fin - debut) * part);
  return `rgb(${entre(120, 200)} ${entre(200, 120)} 255)`;
}

function dessinerPile(pile, gauche, largeur, hauteur, pas) {
  const total = rangs.size;
  pile.forEach((nombre, i) => {
    const rang = rangs.get(nombre);
    const haut = Math.floor(hauteur + i * pas);
    const epaisseur = Math.max(1, Math.floor(hauteur + (i + 1) * pas) - haut - (pas > 4 ? 1 : 0));
    const longueur = Math.max(2, ((rang + 1) / total) * largeur);
    dessin.fillStyle = couleur(total > 1 ? rang / (total - 1) : 0);
    dessin.fillRect(gauche, haut, longueur, epaisseur);
    if (pas >= 16) {
      dessin.fillStyle = longueur > 60 ? '#0c0d18' : '#e1e6f5';
      dessin.fillText(String(nombre), gauche + (longueur > 60 ? 8 : longueur + 6), haut + epaisseur / 2 + 1);
    }
  });
}

function dessiner() {
  const echelle = window.devicePixelRatio || 1;
  const { clientWidth: large, clientHeight: haut } = toile;
  if (toile.width !== Math.round(large * echelle) || toile.height !== Math.round(haut * echelle)) {
    toile.width = Math.round(large * echelle);
    toile.height = Math.round(haut * echelle);
  }
  dessin.setTransform(echelle, 0, 0, echelle, 0, 0);
  dessin.clearRect(0, 0, large, haut);
  dessin.textBaseline = 'middle';
  dessin.font = `13px ${getComputedStyle(document.body).fontFamily}`;
  const marge = 14;
  const entete = 30;
  const colonne = (large - marge * 3) / 2;
  const pas = Math.min(36, (haut - entete - marge) / Math.max(1, rangs.size));
  for (const [nom, pile, gauche] of [['A', piles.a, marge], ['B', piles.b, marge * 2 + colonne]]) {
    dessin.fillStyle = '#ffd23c';
    dessin.fillText(nom, gauche, 16);
    dessin.fillStyle = '#9aa1bd';
    dessin.fillText(String(pile.length), gauche + 18, 16);
    dessinerPile(pile, gauche, colonne, entete, pas);
  }
  un('position').value = String(piles.rang);
  un('jouer').textContent = lecture ? '⏸' : '▶';
  ecrireLesCoups();
}

/** Le coup qui vient d'être joué, entre les précédents et les suivants. */
function ecrireLesCoups() {
  const { operations, rang } = piles;
  const actuel = document.createElement('b');
  actuel.textContent = rang > 0 ? operations[rang - 1] : 'départ';
  const avant = operations.slice(Math.max(0, rang - 7), Math.max(0, rang - 1)).join('  ').padStart(28);
  const apres = operations.slice(rang, rang + 6).join('  ').padEnd(28);
  un('coups').replaceChildren(`${avant}  `, actuel, `  ${apres}`);
}

function raconter() {
  const ligne = un('etat');
  ligne.className = '';
  if (!etat || etat.enCours) {
    ligne.textContent = etat ? 'Compilation et lancement de ton push_swap...' : '';
    return;
  }
  const total = piles.operations.length;
  if (etat.probleme) {
    ligne.className = 'mauvais';
    ligne.textContent = etat.probleme;
    return;
  }
  const bilan = `${etat.nombres.length} nombres · ${total} coup${total > 1 ? 's' : ''}${etat.palier ? ` · ${etat.palier}` : ''}`;
  if (!piles.fini) {
    ligne.textContent = `${bilan} · coup ${piles.rang}`;
    return;
  }
  ligne.className = piles.trie ? 'bon' : 'mauvais';
  ligne.textContent = piles.trie ? `✔ Trié · ${bilan}` : `✘ Pas trié · ${bilan}`;
}

function montrer() {
  raconter();
  dessiner();
}

// ── Lecture ────────────────────────────────────────────────────

function aller(rang) {
  piles.allerA(rang);
  montrer();
}

function arreter() {
  lecture = false;
  montrer();
}

function image(maintenant) {
  if (!lecture) {
    return;
  }
  const total = piles.operations.length;
  const parSeconde = Math.max(COUPS_MIN_PAR_SECONDE, total / (DUREE / 1000)) * VITESSES[vitesse];
  avance += ((maintenant - derniere) / 1000) * parSeconde;
  derniere = maintenant;
  const pas = Math.floor(avance);
  if (pas > 0) {
    avance -= pas;
    aller(piles.rang + pas);
  }
  if (piles.fini) {
    arreter();
    return;
  }
  requestAnimationFrame(image);
}

function basculer() {
  if (lecture || piles.operations.length === 0) {
    arreter();
    return;
  }
  if (piles.fini) {
    piles.allerA(0);
  }
  lecture = true;
  avance = 0;
  derniere = performance.now();
  requestAnimationFrame(image);
  montrer();
}

function pas(sens) {
  lecture = false;
  aller(piles.rang + sens);
}

// ── Commandes ──────────────────────────────────────────────────

function demander(demande) {
  vscode.postMessage({ ...demande, strategie: un('strategie').value });
}

function lancerLesNombres() {
  const texte = un('nombres').value;
  const mots = texte.split(/[\s,;"]+/).filter(Boolean);
  const bon = mots.length > 0 && new Set(mots.map(Number)).size === mots.length && mots.every((mot) => /^[+-]?\d{1,10}$/.test(mot));
  un('nombres').setAttribute('aria-invalid', String(!bon));
  if (bon) {
    demander({ type: 'lancer', texte });
  }
}

un('reglages').addEventListener('submit', (evenement) => {
  evenement.preventDefault();
  lancerLesNombres();
});
for (const bouton of document.querySelectorAll('[data-taille]')) {
  bouton.addEventListener('click', () => demander({ type: 'melanger', taille: Number(bouton.dataset.taille) }));
}
// Les mêmes nombres avec une autre stratégie : c'est ce qu'on veut comparer.
un('strategie').addEventListener('change', () => demander({ type: 'lancer', texte: etat.nombres.join(' ') }));
un('jouer').addEventListener('click', basculer);
un('reculer').addEventListener('click', () => pas(-1));
un('avancer').addEventListener('click', () => pas(1));
un('position').addEventListener('input', ({ target }) => {
  lecture = false;
  aller(Number(target.value));
});
un('vitesse').addEventListener('click', ({ target }) => {
  vitesse = (vitesse + 1) % VITESSES.length;
  target.textContent = `×${String(VITESSES[vitesse]).replace('.', ',')}`;
});
document.addEventListener('keydown', (evenement) => {
  if (evenement.target.matches('input[type=text], select, button')) {
    return;
  }
  const action = { ' ': basculer, ArrowLeft: () => pas(-1), ArrowRight: () => pas(1) }[evenement.key];
  if (action) {
    action();
    evenement.preventDefault();
  }
});
window.addEventListener('resize', dessiner);

window.addEventListener('message', ({ data }) => {
  etat = data;
  lecture = false;
  rangs = new Map([...data.nombres].sort((a, b) => a - b).map((nombre, rang) => [nombre, rang]));
  piles = new Piles(data.nombres, data.coups);
  un('position').max = String(data.coups.length);
  un('strategie').value = data.strategie;
  un('nombres').setAttribute('aria-invalid', 'false');
  // Le résultat arrive pendant que l'étudiant tape déjà d'autres nombres : on ne les efface pas.
  if (document.activeElement !== un('nombres')) {
    un('nombres').value = data.nombres.length <= 20 ? data.nombres.join(' ') : '';
  }
  montrer();
  if (!data.enCours && !data.probleme && data.coups.length > 0) {
    basculer();
  }
});

vscode.postMessage({ type: 'pret' });
