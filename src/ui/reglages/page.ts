import { ACTIONS, GROUPES, type Champ, type Groupe, type Option } from './options.ts';

/** Adresses des fichiers de la page, telles que VS Code les autorise. */
export interface Ressources {
  /** Origine autorisée par VS Code pour les images, le style et le script. */
  source: string;
  style: string;
  script: string;
  titre: string;
  fou: string;
  icones: string[];
}

function echapper(texte: string): string {
  // Espaces insécables : un « ? » ou un « » » ne part jamais seul à la ligne.
  const colle = texte.replace(/ (?=[?!:;»])|(?<=«) /g, '\u00a0');
  return colle.replace(/[&<>"]/g, (signe) => `&#${signe.charCodeAt(0)};`);
}

function apercu({ id }: Option, { icones }: Ressources): string {
  if (id === 'theme') {
    const couleurs = ['bleu', 'violet', 'vert', 'jaune', 'rose'].map((nom) => `<i class="${nom}"></i>`).join('');
    return `<span class="apercu" aria-hidden="true">${couleurs}</span>`;
  }
  if (id === 'icones') {
    return `<span class="apercu" aria-hidden="true">${icones.map((icone) => `<img src="${icone}" alt="">`).join('')}</span>`;
  }
  return '';
}

function ligne(option: Option, ressources: Ressources): string {
  return `
      <button class="ligne" type="button" role="switch" aria-checked="false" data-option="${option.id}">
        <span class="textes">
          <span class="nom">${echapper(option.titre)}${apercu(option, ressources)}</span>
          <span class="explication">${echapper(option.texte)}</span>
        </span>
        <span class="interrupteur" aria-hidden="true"></span>
      </button>`;
}

function champ({ id, titre, forme, refus }: Champ): string {
  return `
      <label class="champ">
        <span class="nom">${echapper(titre)}</span>
        <input type="text" spellcheck="false" autocomplete="off" data-champ="${id}" data-forme="${forme.source}" aria-describedby="refus-${id}">
        <span class="refus" id="refus-${id}" role="alert" data-refus="${echapper(refus)}"></span>
      </label>`;
}

function groupe({ titre, options, champs = [] }: Groupe, ressources: Ressources): string {
  return `
    <section>
      <h2>${echapper(titre)}</h2>${options.map((option) => ligne(option, ressources)).join('')}${champs.map(champ).join('')}
    </section>`;
}

/** La page, sans aucune valeur : le script demande l'état des réglages en s'ouvrant. */
export function ecrirePage(ressources: Ressources): string {
  const { source, style, script, titre, fou } = ressources;
  const actions = Object.entries(ACTIONS)
    .map(([commande, texte]) => `<button class="action" type="button" data-commande="${commande}">${echapper(texte)}</button>`)
    .join('\n      ');
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${source}; style-src ${source}; script-src ${source};">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Réglages de tdf</title>
  <link rel="stylesheet" href="${style}">
</head>
<body>
  <div id="ciel" aria-hidden="true"></div>
  <main>
    <header>
      <img class="titre" src="${titre}" alt="Testeur des Fous">
      <img class="fou" src="${fou}" alt="">
      <h1>Réglages</h1>
    </header>${GROUPES.map((contenu) => groupe(contenu, ressources)).join('')}
    <p id="infos"></p>
    <nav aria-label="Outils">
      ${actions}
    </nav>
    <footer>▲ ▼ choisir&emsp;Entrée : activer ou couper</footer>
  </main>
  <script src="${script}"></script>
</body>
</html>`;
}
