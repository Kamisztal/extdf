import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';
import { lireBilan } from '../src/noyau/bilan.ts';
import { decrire, fuitesVerifiees, lireFuite, responsable, toucheLaMemoire } from '../src/noyau/fuites.ts';
import { fusionner } from '../src/noyau/fusion.ts';
import { fonctionsQuiFuient, Traceur } from '../src/tdf/traceur.ts';
import { dossierTemporaire, ecrire } from './outils.ts';

const FUITE = 'M\tstrtrim\t14\t2\tstrtrim("a", " ")\tft_strdup.c:21:ft_strdup\tft_strtrim.c:30:ft_strtrim';

test('une fuite accuse la ligne de la fonction testée, pas le malloc de celle qu\'elle appelle', () => {
  const contenu = `T\tstrtrim\tleak\t5\t0\t2 bloc(s)\nT\tstrdup\tok\t5\t0\n${FUITE}\nEND\n`;
  const [strtrim, strdup] = lireBilan('libft', contenu).tests;
  const [fuite] = strtrim!.fuites!;
  assert.deepEqual(responsable(fuite!, 'ft_strtrim'), { fichier: 'ft_strtrim.c', ligne: 30, fonction: 'ft_strtrim' });
  assert.deepEqual(responsable(fuite!, 'ft_autre').fichier, 'ft_strdup.c');
  assert.equal(decrire(fuite!), '2 blocs jamais libérés, 14 octets en tout, par exemple pendant strtrim("a", " ")');
  assert.equal(strdup!.fuites, undefined);
  assert.equal(lireFuite(['1', '1', 'cas', '<null>:0:?']), undefined);
});

test('retester une fonction remplace ses fuites, garde celles des autres et l\'audit du rendu', () => {
  const autre = FUITE.replace('strtrim', 'itoa');
  const avant = `T\titoa\tleak\t1\t0\nT\tstrtrim\tleak\t1\t0\nA\tko\tMakefile\t\n${autre}\n${FUITE}\nEND\n`;
  const seule = 'T\titoa\tskip\t0\t0\tnon sélectionnée\nT\tstrtrim\tok\t1\t0\nEND\n';
  const bilan = lireBilan('libft', fusionner(avant, seule, new Date(1000)));
  assert.deepEqual(bilan.tests.map(({ nom, fuites }) => [nom, fuites?.length]), [['ft_itoa', 1], ['ft_strtrim', undefined]]);
  assert.deepEqual(bilan.controles.map(({ titre }) => titre), ['Makefile']);
  // Un nouvel audit remplace l'ancien.
  assert.deepEqual(lireBilan('libft', fusionner(avant, `A\tok\tREADME\t\n${seule}`, new Date(1000))).controles.map(({ titre }) => titre), ['README']);
});

/** Un tests.c réduit à ce que le traceur utilise de celui de tdf. */
const TESTS_C = `
#include <stdio.h>
#include <stdlib.h>
static char g_case[200] = "début";
void *tdf_malloc_s(size_t n) { return (malloc(n)); }
void tdf_free_s(void *p) { free(p); }
static void tst_free(void *p) { free(p); }
#define free(p) tst_free(p)
char *ft_perdue(int n);
int main(void)
{
	int i;
	for (i = 0; i < 3; i++)
	{
		snprintf(g_case, sizeof(g_case), "perdue(%d)", i);
		free(ft_perdue(i));
	}
	return (1);
}
`;

test('le traceur retrouve la ligne du malloc jamais libéré', async (t) => {
  const racine = dossierTemporaire(t);
  ecrire(racine, {
    'tdf/modules/libft/src/tests.c': TESTS_C,
    'projet/aide.c': 'void *tdf_malloc_s(unsigned long n);\n\nchar *aide(void)\n{\n\treturn (tdf_malloc_s(5));\n}\n',
    'projet/ft_perdue.c': 'void *tdf_malloc_s(unsigned long n);\nchar *aide(void);\n\nchar *ft_perdue(int n)\n{\n\t(void)n;\n\taide();\n\treturn (tdf_malloc_s(3));\n}\n',
    'build/vide': '',
  });
  const build = join(racine, 'build');
  const projet = join(racine, 'projet');
  for (const nom of ['aide', 'ft_perdue']) {
    execFileSync('cc', ['-g', '-fsanitize=address,undefined', '-fno-omit-frame-pointer', '-c', join(projet, `${nom}.c`), '-o', join(build, `${nom}.o`)]);
  }
  execFileSync('ar', ['rcs', join(build, 'libtest.a'), join(build, 'aide.o'), join(build, 'ft_perdue.o')]);

  const contenu = 'T\tperdue\tko\t1\t0\tfaux\t(fuite mémoire aussi : corrige d\'abord la logique)\nT\tsaine\tok\t1\t0\nEND\n';
  assert.deepEqual(fonctionsQuiFuient(contenu), ['perdue']);
  const traceur = new Traceur(join(import.meta.dirname, '../ressources/traceur.c'));
  const complet = await traceur.completer(contenu, {
    testeur: { racine: join(racine, 'tdf'), gere: false },
    projet: { module: 'libft', chemin: projet },
    build,
    signal: new AbortController().signal,
  });
  const bilan = lireBilan('libft', complet);
  assert.equal(bilan.termine, true);
  assert.deepEqual(bilan.tests[0]!.fuites, [{
    octets: 15,
    nombre: 3,
    cas: 'perdue(0)',
    appels: [{ fichier: 'aide.c', ligne: 5, fonction: 'aide' }, { fichier: 'ft_perdue.c', ligne: 7, fonction: 'ft_perdue' }],
  }]);
});

test('« aucune fuite » n\'est affirmé que si tdf les a vraiment cherchées', () => {
  const libft = lireBilan('libft', 'T\titoa\tok\t1\t0\nEND\n');
  const printf = lireBilan('printf', 'C\ts\t%s\t5\t0\t0\nT\t5\n');
  const sansValgrind = lireBilan('push_swap', 'S\tMémoire\nL\tNOTE\tvalgrind introuvable : fuites non vérifiées\nF\t0\t0\t0\t/p\n');
  const valgrind = lireBilan('push_swap', 'S\tMémoire\nL\tKO\tvalgrind : 5 nombres\t12 octets perdus\nF\t0\t1\t0\t/p\n');
  assert.deepEqual([libft, printf, sansValgrind, valgrind].map((bilan) => fuitesVerifiees(bilan, true)), [true, false, false, true]);
  assert.equal(fuitesVerifiees(printf, false), true);
  assert.equal(toucheLaMemoire(valgrind.tests[0]!), true);
  assert.equal(toucheLaMemoire(libft.tests[0]!), false);
});

test('retester une fonction garde les contrôles du Makefile', () => {
  const titres = (avant: string, partiel: string) =>
    lireBilan('libft', fusionner(`T\titoa\tok\t1\t0\n${avant}\nEND\n`, `T\titoa\tok\t1\t0\n${partiel}\nEND\n`, new Date(1000))).controles.map(({ titre }) => titre);
  const avant = 'A\tko\tnorminette 3 : 1 erreur\tft_itoa.c\nA\tok\tMakefile à la racine\t';
  // tdf ne refait que la norminette : sa nouvelle ligne remplace l'ancienne, et elle seule.
  assert.deepEqual(titres(avant, 'A\tok\tnorminette 3 : aucune erreur\t').sort(), ['Makefile à la racine', 'norminette 3 : aucune erreur']);
  // Le make échouait à cause de cette fonction, qui vient de changer : on ne sait plus.
  assert.deepEqual(titres('A\tok\tMakefile à la racine\t\nA\tko\tmake crée libft.a\tft_itoa.c:15: error', 'A\tok\tnorminette 3 : aucune erreur\t'), ['norminette 3 : aucune erreur']);
});
