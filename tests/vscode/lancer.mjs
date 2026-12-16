// « npm run test:vscode » : essaie l'extension compilée dans un vrai VS Code, avec un profil jetable.
// Rien n'est téléchargé : c'est le VS Code de la machine, ou celui de la variable VSCODE.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const RACINE = join(import.meta.dirname, '..', '..');
const VSCODE = [
  process.env.VSCODE,
  '/Applications/Visual Studio Code.app/Contents/MacOS/Code',
  '/usr/share/code/code',
  '/snap/code/current/usr/share/code/code',
].find((chemin) => chemin && existsSync(chemin));

const LIBFT = {
  'Makefile': 'NAME = libft.a\nall: $(NAME)\n',
  'libft.h': '#ifndef LIBFT_H\n# define LIBFT_H\nint\tft_isdigit(int c);\n#endif\n',
  'ft_isdigit.c': '#include "libft.h"\n\nint\tft_isdigit(int c)\n{\n\treturn (c >= 48 && c <= 57);\n}\n',
};
const dans = (dossier, fichiers) => Object.fromEntries(Object.entries(fichiers).map(([nom, texte]) => [join(dossier, nom), texte]));

/** Chaque projet est ouvert dans sa propre fenêtre. Ce qu'on y attend est dans suite.cjs. */
const PROJETS = {
  libft: LIBFT,
  push_swap: {
    'Makefile': 'NAME = push_swap\nall:\n\tcc main.c -o push_swap\n',
    'main.c': '#include <unistd.h>\n\nint\tmain(void)\n{\n\twrite(1, "sa\\n", 3);\n\treturn (0);\n}\n',
  },
  minishell: { 'Makefile': 'NAME = minishell\nall: $(NAME)\n', 'main.c': 'int\tmain(void)\n{\n\treturn (0);\n}\n', ...dans('libft', LIBFT) },
};

function ecrire(dossier, fichiers) {
  for (const [nom, texte] of Object.entries(fichiers)) {
    mkdirSync(dirname(join(dossier, nom)), { recursive: true });
    writeFileSync(join(dossier, nom), texte);
  }
}

if (!VSCODE) {
  console.error('VS Code introuvable : donne son chemin dans la variable VSCODE.');
  process.exit(1);
}

let echecs = 0;
for (const [nom, fichiers] of Object.entries(PROJETS)) {
  // Un chemin court : VS Code refuse les sockets de plus de 103 caractères.
  const bac = mkdtempSync(join(process.platform === 'darwin' ? '/tmp' : tmpdir(), 'tdf-'));
  try {
    ecrire(join(bac, nom), fichiers);
    // Un faux testeur : ces essais portent sur l'affichage, pas sur tdf.
    ecrire(join(bac, 'maison/.tdf-vscode/testeur_des_fous'), { 'run.sh': '', 'moteur/version.h': '# define TDF_VERSION "3.9.0"\n' });
    ecrire(join(bac, 'profil/User'), {
      'settings.json': JSON.stringify({ 'update.mode': 'none', 'tdf.miseAJourAuto': false, 'tdf.norminette': false, 'tdf.login': 'marvin', 'tdf.email': 'marvin@42.fr', 'telemetry.telemetryLevel': 'off' }),
    });
    const { status } = spawnSync(VSCODE, [
      join(bac, nom), `--extensionDevelopmentPath=${RACINE}`, `--extensionTestsPath=${join(RACINE, 'tests/vscode/suite.cjs')}`,
      `--user-data-dir=${join(bac, 'profil')}`, `--extensions-dir=${join(bac, 'extensions')}`,
      '--disable-workspace-trust', '--skip-welcome', '--skip-release-notes', '--use-inmemory-secretstorage',
      '--disable-extension=vscode.github', '--disable-extension=vscode.github-authentication',
    ], { env: { ...process.env, HOME: join(bac, 'maison'), TDF_PROJET: nom, TDF_RAPPORT: join(bac, 'rapport') }, stdio: process.env.DETAILS ? 'inherit' : 'ignore', timeout: 120_000 });
    console.log(`${status === 0 ? '✔' : '✖'} ${nom}`);
    if (status !== 0) {
      echecs++;
      console.log(existsSync(join(bac, 'rapport')) ? readFileSync(join(bac, 'rapport'), 'utf8') : '  VS Code ne s\'est pas lancé (DETAILS=1 pour en savoir plus).');
    }
  } finally {
    rmSync(bac, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
process.exitCode = echecs ? 1 : 0;
