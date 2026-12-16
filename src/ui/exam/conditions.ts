import * as vscode from 'vscode';

/**
 * Conditions réelles : Copilot et les autres aides de VS Code sont coupés pendant l'examen. Le langage
 * « C (conditions d'examen) » ne suffit pas : Ctrl+I et « Generate code » ne dépendent pas du langage.
 * Ce sont des réglages de l'étudiant : on note ce qu'il avait, et on le rend même si VS Code s'est fermé au milieu.
 */
const REGLAGES: Record<string, unknown> = {
  'chat.disableAIFeatures': true,
  'workbench.editor.empty.hint': 'hidden',
};
const CLE = 'reglagesAvantExamen';

interface Note {
  /** Ce processus de VS Code fait passer l'examen : une autre fenêtre ne doit pas rendre les réglages à sa place. */
  pid: number;
  avant: Record<string, unknown>;
}

function enVie(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function ecrire(nom: string, valeur: unknown): Promise<void> {
  try {
    await vscode.workspace.getConfiguration().update(nom, valeur, vscode.ConfigurationTarget.Global);
  } catch {
    // Un VS Code plus ancien ne connaît pas ce réglage, et n'a pas l'aide qu'il coupe.
  }
}

export async function couperLesAides(memoire: vscode.Memento): Promise<void> {
  if (memoire.get<Note>(CLE)) {
    return;
  }
  const reglages = vscode.workspace.getConfiguration();
  const avant = Object.fromEntries(Object.keys(REGLAGES).map((nom) => [nom, reglages.inspect(nom)?.globalValue]));
  await memoire.update(CLE, { pid: process.pid, avant } satisfies Note);
  for (const [nom, valeur] of Object.entries(REGLAGES)) {
    await ecrire(nom, valeur);
  }
}

/** À la fin de l'examen, et au démarrage si VS Code s'est fermé pendant un examen. */
export async function rendreLesAides(memoire: vscode.Memento): Promise<void> {
  const note = memoire.get<Note>(CLE);
  if (!note || (note.pid !== process.pid && enVie(note.pid))) {
    return;
  }
  for (const nom of Object.keys(REGLAGES)) {
    // Absent de la note : l'étudiant n'avait rien réglé, VS Code reprend sa valeur de base.
    await ecrire(nom, note.avant[nom]);
  }
  await memoire.update(CLE, undefined);
}
