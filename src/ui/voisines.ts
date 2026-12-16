import * as vscode from 'vscode';

/** Les autres extensions de 42 : quand l'une fait déjà le travail, la nôtre la laisse faire. */
const VOISINES = {
  header: /42[-_ ]?header|header[-_ ]?42/i,
  norminette: /norminette/i,
} as const;

/** Nom de l'extension installée qui s'en occupe déjà, ou undefined. */
export function extensionQuiFaitDeja(travail: keyof typeof VOISINES): string | undefined {
  const voisine = vscode.extensions.all.find(({ id }) => !id.startsWith('tdf-vscode.') && VOISINES[travail].test(id.split('.')[1] ?? ''));
  return voisine && ((voisine.packageJSON as { displayName?: string }).displayName ?? voisine.id);
}
