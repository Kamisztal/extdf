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

window.addEventListener('message', ({ data: { options, projet, champs, trouves, infos } }) => {
  const section = document.getElementById('ce-projet');
  section.hidden = !projet;
  section.querySelector('h2').textContent = projet ? `Ce projet : ${projet.nom}` : '';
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

vscode.postMessage({ type: 'pret' });
