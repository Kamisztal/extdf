// Lancé par VS Code au redémarrage qui suit la désinstallation (« vscode:uninstall »).
// Retire ce que l'extension a installé, sans jamais toucher au code écrit par l'étudiant.
const { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { homedir } = require('node:os');
const { dirname, join } = require('node:path');

/** Dans le testeur : les exercices d'examen et de la banque écrits par l'étudiant. La même liste est dans src/tdf/installation.ts. */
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

function echapper(texte) {
  return String(texte).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Retire une ligne du JSON avec une seule virgule : celle d'après, ou celle d'avant si c'était la dernière ligne. */
function retirer(texte, entree) {
  const suivie = new RegExp(`\\s*${entree}\\s*,`);
  return suivie.test(texte) ? texte.replace(suivie, '') : texte.replace(new RegExp(`(?:,\\s*|\\s*)${entree}`), '');
}

/** Le settings.json noté, et ceux des profils de VS Code rangés à côté. */
function fichiersDeReglages(fichier) {
  const profils = join(dirname(fichier), 'profiles');
  const noms = existsSync(profils) ? readdirSync(profils) : [];
  return [fichier, ...noms.map((nom) => join(profils, nom, 'settings.json'))];
}

/** Remet le thème et les icônes d'avant, notés par src/ui/apparence.ts. Rien d'autre ne change dans ces fichiers. */
function rendreLApparence(maison) {
  const note = JSON.parse(lire(join(maison, 'apparence.json')) ?? '{}');
  for (const [reglage, { fichier, valeur, avant }] of Object.entries(note)) {
    const cle = `"workbench\\.${echapper(reglage)}"\\s*:\\s*`;
    const entree = `${cle}"${echapper(valeur)}"`;
    for (const reglages of fichiersDeReglages(fichier)) {
      const texte = lire(reglages);
      if (texte && new RegExp(entree).test(texte)) {
        writeFileSync(reglages, typeof avant === 'string'
          ? texte.replace(new RegExp(`(${cle})"${echapper(valeur)}"`), (_, debut) => debut + JSON.stringify(avant))
          : retirer(texte, entree));
      }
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

module.exports = { desinstaller, TRAVAIL };

if (require.main === module) {
  desinstaller(homedir());
}
