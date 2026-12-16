import esbuild from 'esbuild';

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

/** Ces messages sont attendus par la tâche « watch » de .vscode/tasks.json. */
const annonces = {
  name: 'annonces',
  setup(build) {
    build.onStart(() => console.log('[tdf] compilation...'));
    build.onEnd((resultat) => {
      for (const { text, location } of resultat.errors) {
        const ou = location ? `${location.file}:${location.line}:${location.column}` : 'esbuild:1:1';
        console.error(`${ou}: erreur: ${text}`);
      }
      console.log('[tdf] compilation terminée');
    });
  },
};

const contexte = await esbuild.context({
  entryPoints: ['src/extension.ts'],
  outfile: 'dist/extension.js',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  external: ['vscode'],
  minify: production,
  // Les erreurs du journal gardent les vrais noms : on sait où chercher.
  keepNames: true,
  sourcemap: !production,
  logLevel: 'silent',
  plugins: [annonces],
});

if (watch) {
  await contexte.watch();
} else {
  try {
    await contexte.rebuild();
  } catch {
    process.exitCode = 1;
  }
  await contexte.dispose();
}
