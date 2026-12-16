/** Le squelette commun aux pages de l'extension : mêmes couleurs, même ciel, mêmes interdits. */

export interface Habits {
  /** Origine autorisée par VS Code pour les images, les styles et les scripts. */
  source: string;
  styles: string[];
  scripts: string[];
}

export function echapper(texte: string): string {
  // Espaces insécables : un « ? » ou un « » » ne part jamais seul à la ligne.
  const colle = texte.replace(/ (?=[?!:;»])|(?<=«) /g, ' ');
  return colle.replace(/[&<>"]/g, (signe) => `&#${signe.charCodeAt(0)};`);
}

export function ecrireDocument(titre: string, { source, styles, scripts }: Habits, corps: string): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${source}; style-src ${source}; script-src ${source};">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${echapper(titre)}</title>
  ${styles.map((style) => `<link rel="stylesheet" href="${style}">`).join('\n  ')}
</head>
<body>
  <div id="ciel" aria-hidden="true"></div>
  <main>${corps}
  </main>
  ${scripts.map((script) => `<script type="module" src="${script}"></script>`).join('\n  ')}
</body>
</html>`;
}
