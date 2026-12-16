// Lancé par VS Code au redémarrage qui suit la désinstallation (« vscode:uninstall »).
// Retire ce que l'extension a installé, sans jamais toucher au code écrit par l'étudiant.
const { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { homedir } = require('node:os');
const { join } = require('node:path');

/** Dans le testeur : les exercices d'examen et de la banque écrits par l'étudiant. */
const TRAVAIL = ['exam', 'banque_travail'];

function lire(fichier) {
  try {
    return readFileSync(fichier, 'utf8');
  } catch {
    return undefined;
  }
}

function supprimer(...chemin) {
  rmSync(join(...chemin), { recursive: true, force: true });
}

/** Remet le thème et les icônes d'avant, notés par src/ui/apparence.ts. Rien d'autre ne change dans ce fichier. */
function rendreLApparence(maison) {
  const note = JSON.parse(lire(join(maison, 'apparence.json')) ?? '{}');
  for (const [reglage, { fichier, valeur, avant }] of Object.entries(note)) {
    const texte = lire(fichier);
    const cherche = new RegExp(`("workbench\\.${reglage}"\\s*:\\s*)"${valeur}"`);
    if (texte && cherche.test(texte)) {
      const neuf = typeof avant === 'string'
        ? texte.replace(cherche, (_, debut) => debut + JSON.stringify(avant))
        : texte.replace(new RegExp(`\\s*${cherche.source}\\s*,?`), '');
      writeFileSync(fichier, neuf);
    }
  }
}

function retirerLeTesteur(maison, commande) {
  const testeur = join(maison, 'testeur_des_fous');
  // L'étudiant a installé la commande « tdf » depuis ce testeur : il s'en sert encore dans son terminal.
  if (lire(commande)?.includes(`# racine=${testeur}\n`)) {
    return;
  }
  for (const nom of existsSync(testeur) ? readdirSync(testeur) : []) {
    if (!TRAVAIL.includes(nom)) {
      supprimer(testeur, nom);
    }
  }
  if (existsSync(testeur) && readdirSync(testeur).length === 0) {
    supprimer(testeur);
  }
}

function desinstaller(utilisateur) {
  const maison = join(utilisateur, '.tdf-vscode');
  if (!existsSync(maison)) {
    return;
  }
  try {
    rendreLApparence(maison);
  } catch {
    // Un fichier abîmé ne doit pas empêcher de libérer la place.
  }
  supprimer(maison, 'apparence.json');
  supprimer(maison, 'norminette');
  supprimer(maison, 'resultats');
  retirerLeTesteur(maison, join(utilisateur, '.local', 'bin', 'tdf'));
  if (readdirSync(maison).length === 0) {
    supprimer(maison);
  }
}

module.exports = { desinstaller };

if (require.main === module) {
  desinstaller(homedir());
}
