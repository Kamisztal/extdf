// Script de la page de réglages. Il n'invente rien : il affiche l'état reçu de l'extension
// et lui envoie les demandes (voir src/ui/reglages/options.ts).
const vscode = acquireVsCodeApi();
const tous = (selecteur) => [...document.querySelectorAll(selecteur)];

for (const ligne of tous('[data-option]')) {
  ligne.addEventListener('click', () => vscode.postMessage({ type: 'basculer', id: ligne.dataset.option }));
}

for (const bouton of tous('[data-commande]')) {
  bouton.addEventListener('click', () => vscode.postMessage({ type: 'lancer', commande: bouton.dataset.commande }));
}

for (const champ of tous('[data-champ]')) {
  const refus = document.getElementById(champ.getAttribute('aria-describedby'));
  champ.addEventListener('change', () => {
    const valeur = champ.value.trim();
    const bon = new RegExp(champ.dataset.forme).test(valeur);
    champ.setAttribute('aria-invalid', String(!bon));
    refus.textContent = bon ? '' : refus.dataset.refus;
    if (bon) {
      vscode.postMessage({ type: 'ecrire', id: champ.dataset.champ, valeur });
    }
  });
}

// Comme dans le menu de tdf : les flèches passent d'une ligne à l'autre.
document.addEventListener('keydown', (evenement) => {
  const pas = { ArrowDown: 1, ArrowUp: -1 }[evenement.key];
  if (pas) {
    const lignes = tous('[data-option], [data-champ], [data-commande]');
    const actuelle = lignes.indexOf(document.activeElement);
    lignes[actuelle < 0 ? 0 : (actuelle + pas + lignes.length) % lignes.length].focus();
    evenement.preventDefault();
  }
});

window.addEventListener('message', ({ data: { options, champs, trouves, infos } }) => {
  for (const ligne of tous('[data-option]')) {
    ligne.setAttribute('aria-checked', String(options[ligne.dataset.option]));
  }
  for (const champ of tous('[data-champ]')) {
    const id = champ.dataset.champ;
    champ.placeholder = trouves[id] ? `${trouves[id]} (trouvé tout seul)` : 'à remplir';
    // On n'efface pas ce que l'étudiant est en train d'écrire, ni une saisie refusée.
    if (champ !== document.activeElement && champ.getAttribute('aria-invalid') !== 'true') {
      champ.value = champs[id];
    }
  }
  document.getElementById('infos').textContent = infos.join('\n');
});

// Le ciel du menu de tdf : quelques étoiles, toujours aux mêmes places.
const ciel = document.getElementById('ciel');
for (let i = 0; i < 36; i++) {
  const etoile = document.createElement('span');
  etoile.textContent = i % 4 === 0 ? '*' : '·';
  etoile.style.left = `${(i * i * 13.7 + i * 61.8) % 100}%`;
  etoile.style.top = `${(i * 37.7) % 100}%`;
  etoile.style.animationDelay = `${-(i % 7)}s`;
  ciel.append(etoile);
}

vscode.postMessage({ type: 'pret' });
