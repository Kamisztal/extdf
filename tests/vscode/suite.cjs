// Tourne à l'intérieur de VS Code, un projet par fenêtre (voir lancer.mjs).
const assert = require('node:assert/strict');
const { rmSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const vscode = require('vscode');

const DOSSIER = vscode.workspace.workspaceFolders[0].uri.fsPath;
const pause = (ms) => new Promise((fini) => setTimeout(fini, ms));

/** Attend qu'une condition devienne vraie : l'affichage de VS Code n'est jamais immédiat. */
async function attendre(quoi, condition) {
  for (let essai = 0; essai < 100; essai++) {
    const valeur = await condition();
    if (valeur) {
      return valeur;
    }
    await pause(100);
  }
  throw new assert.AssertionError({ message: `jamais arrivé : ${quoi}` });
}

async function ouvrir(...chemin) {
  return vscode.window.showTextDocument(vscode.Uri.file(join(DOSSIER, ...chemin)));
}

async function boutons({ document }) {
  const lentilles = await vscode.commands.executeCommand('vscode.executeCodeLensProvider', document.uri, 20);
  return lentilles.map(({ command }) => command?.title).filter(Boolean);
}

const onglets = () => vscode.window.tabGroups.all.flatMap(({ tabs }) => tabs).map(({ label }) => label);

const SUITES = {
  async libft() {
    const editeur = await ouvrir('ft_isdigit.c');
    await attendre('le bouton Tester', async () => (await boutons(editeur)).some((titre) => titre.includes('Tester')));
    await editeur.edit((edition) => edition.insert(new vscode.Position(4, 0), '\tprintf("x");\n'));
    await attendre('la fonction interdite soulignée', () => vscode.languages.getDiagnostics(editeur.document.uri)
      .some(({ message, severity }) => message.includes('printf') && severity === vscode.DiagnosticSeverity.Warning));
    // Un fichier écrit par le terminal, jamais ouvert ici.
    const ailleurs = join(DOSSIER, 'ft_isalpha.c');
    const interdites = () => vscode.languages.getDiagnostics(vscode.Uri.file(ailleurs)).filter(({ message }) => message.includes('puts'));
    writeFileSync(ailleurs, 'int\tft_isalpha(int c)\n{\n\tputs("x");\n\treturn (c);\n}\n');
    await attendre('le fichier du terminal relu', () => interdites().length === 1);
    rmSync(ailleurs);
    await attendre('le fichier supprimé oublié', () => interdites().length === 0);
    await vscode.commands.executeCommand('tdf.header42');
    assert.match(editeur.document.getText(), /By: marvin <marvin@42\.fr>/);
    await vscode.commands.executeCommand('tdf.reglages');
    await attendre('la page de réglages', () => onglets().some((nom) => nom.includes('Réglages')));
    await vscode.window.showTextDocument(editeur.document, vscode.ViewColumn.One);
    void vscode.commands.executeCommand('tdf.basculerProjet');
    await attendre('plus aucun bouton une fois tdf coupé', async () => (await boutons(editeur)).length === 0);
  },

  async push_swap() {
    const editeur = await ouvrir('main.c');
    await attendre('le bouton « Voir pas à pas »', async () => (await boutons(editeur)).includes('Voir pas à pas'));
    await vscode.commands.executeCommand('tdf.piles');
    assert.ok(onglets().includes('push_swap pas à pas'));
    const fichiers = await vscode.workspace.fs.readDirectory(vscode.Uri.file(DOSSIER));
    assert.deepEqual(fichiers.map(([nom]) => nom).sort(), ['Makefile', 'main.c'], 'rien ne doit être compilé dans le projet');
  },

  async minishell() {
    for (const chemin of [['main.c'], ['libft', 'ft_isdigit.c']]) {
      const editeur = await ouvrir(...chemin);
      await pause(1500);
      assert.deepEqual(await boutons(editeur), [], `des boutons dans ${chemin.join('/')}`);
      const avant = editeur.document.getText();
      await editeur.edit((edition) => edition.insert(new vscode.Position(0, 0), '\n'));
      await editeur.document.save();
      assert.equal(editeur.document.getText(), `\n${avant}`, 'l\'enregistrement ne doit rien ajouter');
      assert.deepEqual(vscode.languages.getDiagnostics(editeur.document.uri).filter(({ source }) => /tdf|norm/i.test(source ?? '')), []);
    }
  },
};

exports.run = async () => {
  try {
    const extension = vscode.extensions.getExtension('tdf-vscode.tdf-vscode');
    assert.ok(extension, 'extension absente');
    await SUITES[process.env.TDF_PROJET]();
    const connues = await vscode.commands.getCommands(true);
    for (const { command } of extension.packageJSON.contributes.commands) {
      assert.ok(connues.includes(command), `commande absente : ${command}`);
    }
  } catch (erreur) {
    writeFileSync(process.env.TDF_RAPPORT, `  ${erreur.message}\n`);
    throw erreur;
  }
};
