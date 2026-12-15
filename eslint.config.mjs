import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/', '.vscode-test/'] },
  {
    files: ['src/**/*.ts', 'tests/**/*.ts'],
    extends: [...tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      eqeqeq: 'error',
      curly: 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      // node:test renvoie des promesses que le lanceur attend lui-même.
      '@typescript-eslint/no-floating-promises': ['error', { allowForKnownSafeCalls: [{ from: 'package', package: 'node:test', name: ['test', 'describe', 'it'] }] }],
    },
  },
  {
    // Le noyau et la couche tdf restent testables sans VS Code.
    files: ['src/noyau/**/*.ts', 'src/tdf/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', 'vscode'] },
  },
);
