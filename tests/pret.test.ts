import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lireBilan } from '../src/noyau/bilan.ts';
import { preparer, type Dossier, type Pret } from '../src/noyau/pret.ts';
import { relire } from '../src/noyau/relecture.ts';

const PROPRE = 'T\tatoi\tok\t1\t0\nA\tok\tMakefile à la racine\t\nA\tok\tun 2e make ne relink pas\t\nEND\n';

function dossier(contenu: string | undefined, autres: Partial<Dossier> = {}): Dossier {
  return {
    module: 'libft',
    bilan: contenu === undefined ? undefined : lireBilan('libft', contenu),
    perime: false,
    situer: () => undefined,
    trouver: (fichier) => `/p/${fichier}`,
    fuitesVerifiees: true,
    norme: new Map(),
    remarques: [],
    parasites: [],
    oublies: [],
    git: { nonCommites: [], nonPousses: 0 },
    racine: '/p',
    ...autres,
  };
}

function etats({ rubriques }: Pret): string {
  return rubriques.map(({ titre, etat }) => `${titre}:${etat}`).join(' ');
}

test('prêt seulement quand tout est vérifié et que rien n\'a changé depuis', () => {
  assert.equal(preparer(dossier(PROPRE)).verdict, 'pret');
  assert.equal(preparer(dossier(undefined)).verdict, 'a verifier');
  assert.equal(preparer(dossier(PROPRE, { perime: true })).verdict, 'a verifier');
  assert.equal(preparer(dossier(PROPRE, { norme: undefined })).verdict, 'a verifier');
  assert.equal(preparer(dossier(PROPRE, { fuitesVerifiees: false })).rubriques[0]!.etat, 'note');
  // Une note n'empêche pas de rendre.
  const avecNotes = preparer(dossier(PROPRE, { git: { nonCommites: ['ft_atoi.c'], nonPousses: 2 } }));
  assert.equal(avecNotes.verdict, 'pret');
  assert.deepEqual(avecNotes.rubriques.at(-1)!.constats.map(({ titre }) => titre), ['1 fichier à commiter', '2 commits à pousser']);
});

test('chaque contrôle de tdf va dans la bonne rubrique, avec un lien vers le fichier', () => {
  const pret = preparer(dossier([
    'T\tatoi\tko\t1\t0\tfaux', 'T\tsplit\tskip\t0\t0',
    'A\tko\tun 2e make ne relink pas\tcc -c ft_atoi.c', 'A\twarn\tREADME.md : 1re ligne imposée par le sujet\tattendu',
    'A\tko\tft_split.c:12\tfonction aide non static', 'A\tko\tfichier parasite : main.c (erreur moulinette)\t', 'A\tko\tnorminette 3 : 2 erreurs\t', 'END', '',
  ].join('\n')));
  assert.equal(etats(pret), 'Tests:ko Norme:ok Makefile:ko Code:ko Fichiers:note');
  assert.equal(pret.aCorriger, 4);
  assert.deepEqual(pret.rubriques[3]!.constats[0]!.lieu, { chemin: '/p/ft_split.c', ligne: 11 });
  assert.equal(pret.rubriques[4]!.constats[0]!.lieu!.chemin, '/p/README.md');
});

test('une faute vue par la relecture et par tdf n\'est comptée qu\'une fois', () => {
  const remarques = relire('libft', [
    { chemin: '/p/libft.h', contenu: 'int ft_atoi(char *s);\n' },
    { chemin: '/p/ft_atoi.c', contenu: 'int ft_atoi(const char *s)\n{\n\treturn (atoi(s));\n}\n' },
    { chemin: '/p/ft_itoa.c', contenu: 'char *ft_itoa(int n)\n{\n\treturn (0);\n}\n' },
  ]);
  assert.deepEqual(remarques.map(({ genre, nom, ligne }) => [genre, nom, ligne]), [
    ['prototype', 'ft_atoi', 0], ['interdite', 'atoi', 2], ['prototype', 'ft_itoa', 0],
  ]);
  const { rubriques } = preparer(dossier(
    `P\tatoi\tko\ttrouvé : x\nA\tko\tseuls malloc, free et write viennent de la libc\tinterdit : atoi\n${PROPRE}`, { remarques },
  ));
  assert.equal(rubriques.find(({ titre }) => titre === 'Code')!.constats.length, 3);
});

test('push_swap : les contrôles de rendu ne sont pas comptés dans les tests', () => {
  const contenu = 'S\tRendu · ce que le sujet demande\nL\tOK\tMakefile : NAME, all\nL\tKO\tREADME.md à la racine\tabsent\nS\tArguments\nL\tOK\tsans argument\nF\t2\t1\t0\t/p\n';
  const pret = preparer({ ...dossier(''), module: 'push_swap', bilan: lireBilan('push_swap', contenu) });
  assert.equal(etats(pret), 'Tests:ok Norme:ok Makefile:ok Code:ok Fichiers:ko');
  assert.equal(pret.rubriques[0]!.resume, '1/1');
});
