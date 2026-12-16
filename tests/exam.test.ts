import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { duree, fichiersDemandes, lireCorrection, lireEtat, lireListe, lireSujet } from '../src/noyau/exam.ts';
import { Exercices } from '../src/tdf/exercices.ts';
import { lireAction } from '../src/ui/exam/page.ts';
import { dossierTemporaire, ecrire, fixture } from './outils.ts';

test('l\'état de l\'examshell : un examen de 3 h, puis rien quand il est fini', () => {
  const session = lireEtat('1 0 2 ft_putstr 1797417590 10800 25 1 3 0 1797417599 1 0 2 0\n')!;
  assert.deepEqual(session, {
    mode: 'examen', niveau: 2, exercice: 'ft_putstr', debut: 1797417590000, fin: 1797417590000 + 3 * 3600 * 1000,
    points: 25, echecs: 1, reussis: 1, langue: 0,
  });
  assert.equal(lireEtat('1 1 1 inter 1797417590 0 0 0 0 0 0 0 0 2 1')!.fin, undefined);
  for (const mauvais of ['', '0 0 1 inter 1 0 0 0 0 0 0 0 0 2 1', '1 0 1 inter', '1 0 1 ../../x 1 0 0 0 0 0 0 0 0 2 1', '1 9 1 inter 1 0 0 0 0 0 0 0 0 2 1']) {
    assert.equal(lireEtat(mauvais), undefined);
  }
});

test('durée du chrono', () => {
  assert.deepEqual([10800000, 10799000, 61000, -5].map(duree), ['3:00:00', '2:59:59', '0:01:01', '0:00:00']);
});

test('la liste de la banque', () => {
  const liste = lireListe('bruit\nB\texam\tinter\t2\t1\tprogramme\t0\nB\tlibft\tft_lstget\t15\t0\tparcours et bornes\t0\nB\tautre\tx\t1\t0\ty\t0\nB\texam\t../x\t1\t0\ty\t0\n');
  assert.deepEqual(liste, [
    { source: 'exam', nom: 'inter', niveau: 2, fait: true, notion: 'programme' },
    { source: 'libft', nom: 'ft_lstget', niveau: 15, fait: false, notion: 'parcours et bornes' },
  ]);
});

test('le sujet et les fichiers demandés', () => {
  const sujet = lireSujet('Exercice           : inter\nFonctions permises : write\n------------------------------\n\nÉcris un programme.\n\n$> ./inter "a : b"\n');
  assert.deepEqual(sujet.fiche, [{ nom: 'Exercice', valeur: 'inter' }, { nom: 'Fonctions permises', valeur: 'write' }]);
  assert.equal(sujet.texte, 'Écris un programme.\n\n$> ./inter "a : b"');
  assert.deepEqual(lireSujet('tout court'), { fiche: [], texte: 'tout court' });
  assert.deepEqual(fichiersDemandes('niveau=3\nfichiers=ft_list_size.c ft_list.h\n'), ['ft_list_size.c', 'ft_list.h']);
  assert.deepEqual(fichiersDemandes('fichiers=../x.c /etc/y.c z.sh'), []);
});

test('une correction ratée garde l\'attendu et l\'obtenu, sans les cadres de tdf', () => {
  const { verdict, detail } = lireCorrection(fixture('banque-ko.txt'), 1);
  assert.equal(verdict, 'rate');
  assert.match(detail, /^= ft_strlen · sortie différente\n\n\$> \.\/test \| cat -e/);
  assert.match(detail, /--- attendu\n0\$/);
  assert.doesNotMatch(detail, /[═║]|trace :|Correction de|réussis/);
  assert.equal(lireCorrection('  SUCCESS', 0).verdict, 'reussi');
});

test('sur Mac, un refus de tdf qui ne vient pas du code n\'est pas un échec', () => {
  const exam = '  mémoire : 1 test(s) avec une erreur mémoire\n==1==AddressSanitizer: detect_leaks is not supported on this platform.\n';
  const entrainement = '   plantage ou erreur mémoire\n   ==1==AddressSanitizer: detect_leaks is not supported on this platform.\n';
  assert.equal(lireCorrection(exam, 1).verdict, 'memoire non verifiee');
  assert.equal(lireCorrection(entrainement, 1).verdict, 'impossible');
  assert.equal(lireCorrection('exos_pf.c:5:10: fatal error: \'malloc.h\' file not found', 1).verdict, 'impossible');
  // Une vraie erreur mémoire, sous Linux, reste un échec.
  assert.equal(lireCorrection('  mémoire : 1 test(s)\n==1==ERROR: LeakSanitizer: detected memory leaks', 1).verdict, 'rate');
});

test('ouvrir un exercice crée ses fichiers, sans effacer un travail commencé', async (t) => {
  const racine = dossierTemporaire(t);
  ecrire(racine, {
    'banque/exam/inter/meta': 'fichiers=inter.c\n',
    'banque/exam/inter/sujet.fr.txt': 'bonjour', 'banque/exam/inter/sujet.en.txt': 'hello',
    'modules/exam/run.sh': [
      'case "$1" in',
      '--banque-ouvrir) mkdir -p "$TDF_RACINE/banque_travail/$2/$3"; echo "$TDF_RACINE/banque_travail/$2/$3" ;;',
      '--banque-corriger) echo "libft=$TDF_LIBFT" ; exit 1 ;;',
      'esac',
    ].join('\n'),
  });
  const exercices = new Exercices({ racine, gere: false }, { libft: '/ma/libft' });
  const inter = { source: 'exam', nom: 'inter', niveau: 2, fait: false, notion: '' } as const;
  const [fichier] = await exercices.ouvrir(inter);
  assert.equal(fichier, join(racine, 'banque_travail/exam/inter/inter.c'));
  assert.equal(existsSync(fichier), true);
  writeFileSync(fichier, 'int x;');
  await exercices.ouvrir(inter);
  assert.equal(readFileSync(fichier, 'utf8'), 'int x;');
  assert.deepEqual(await exercices.corriger(inter), { verdict: 'rate', detail: 'libft=/ma/libft' });
  assert.deepEqual([0, 1, 7].map((langue) => exercices.sujet('exam', 'inter', langue)), ['bonjour', 'hello', 'bonjour']);
  await assert.rejects(exercices.lister());
});

test('le panneau n\'envoie que ses propres actions', () => {
  assert.equal(lireAction({ type: 'grademe' }), 'grademe');
  for (const mauvaise of [undefined, null, {}, { type: 'rm' }, { type: 'toString' }]) {
    assert.equal(lireAction(mauvaise), undefined);
  }
});
