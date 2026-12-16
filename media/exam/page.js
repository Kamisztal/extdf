// Script du panneau d'exercice : il affiche l'état reçu de l'extension (voir src/ui/exam/page.ts).
const vscode = acquireVsCodeApi();
const un = (id) => document.getElementById(id);
const MODES = { examen: 'Examen', entrainement: 'Entraînement', serie: 'Série' };
const VERDICTS = {
  reussi: ['reussi', '✔ SUCCESS', ''],
  rate: ['rate', '✘ FAILURE', ''],
  'memoire non verifiee': ['note', '✔ SORTIES BONNES', 'Toutes les sorties attendues sont là. tdf ne peut pas chercher les fuites sur Mac : il refuse donc l\'exercice, sans que ton code soit en cause. Corrige-le sur un poste de l\'école pour le valider vraiment.'],
  impossible: ['note', 'PAS CORRIGEABLE ICI', 'Les tests de cet exercice ne tournent pas sur cette machine. Ton code n\'a pas été testé : essaie sur un poste de l\'école.'],
};

let examen;

for (const bouton of document.querySelectorAll('[data-action]')) {
  bouton.addEventListener('click', () => vscode.postMessage({ type: bouton.dataset.action }));
}

function duree(millisecondes) {
  const secondes = Math.max(0, Math.floor(millisecondes / 1000));
  const deux = (nombre) => String(nombre).padStart(2, '0');
  return `${Math.floor(secondes / 3600)}:${deux(Math.floor(secondes / 60) % 60)}:${deux(secondes % 60)}`;
}

function chrono() {
  if (examen) {
    const { debut, fin } = examen;
    un('reste').textContent = fin ? `reste ${duree(fin - Date.now())}` : `${duree(Date.now() - debut)} écoulé`;
    un('reste').className = fin && fin - Date.now() < 30 * 60 * 1000 ? 'urgent' : '';
  }
}
setInterval(chrono, 1000);

function suivre() {
  un('suivi').hidden = !examen;
  if (!examen) {
    return;
  }
  const { mode, niveau, points, reussis } = examen;
  un('mode').textContent = MODES[mode];
  un('cases').replaceChildren(...(mode === 'examen' ? [1, 2, 3, 4] : []).map((rang) => {
    const carre = document.createElement('span');
    carre.className = `n${rang}`;
    carre.textContent = rang < niveau ? '■' : rang === niveau ? '▣' : '□';
    return carre;
  }));
  un('points').textContent = mode === 'examen' ? `${points}/100` : `${reussis} réussi${reussis > 1 ? 's' : ''}`;
  chrono();
}

function corriger(correction) {
  un('correction').hidden = !correction;
  for (const bouton of document.querySelectorAll('.entrainement button')) {
    bouton.disabled = correction === 'en cours';
  }
  const [classe, titre, explication] = correction === 'en cours' ? ['attente', 'Correction en cours...', ''] : VERDICTS[correction?.verdict] ?? ['', '', ''];
  un('verdict').className = classe;
  un('verdict').textContent = titre;
  un('explication').textContent = explication;
  un('detail').textContent = correction?.detail ?? '';
  if (correction) {
    un('correction').scrollIntoView({ block: 'start' });
  }
}

let affiche;
window.addEventListener('message', ({ data }) => {
  examen = data.examen;
  un('nom').textContent = data.nom;
  un('contexte').textContent = data.contexte;
  un('texte').textContent = data.sujet.texte;
  un('fiche').replaceChildren(...data.sujet.fiche.flatMap(({ nom, valeur }) => {
    const [terme, texte] = [document.createElement('dt'), document.createElement('dd')];
    terme.textContent = nom;
    texte.textContent = valeur;
    return [terme, texte];
  }));
  document.querySelector('nav.examen').hidden = !examen;
  document.querySelector('nav.entrainement').hidden = Boolean(examen);
  if (affiche !== data.nom) {
    affiche = data.nom;
    window.scrollTo(0, 0);
  }
  suivre();
  corriger(data.correction);
});

vscode.postMessage({ type: 'pret' });
