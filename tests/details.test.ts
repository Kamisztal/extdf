import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Test } from '../src/noyau/bilan.ts';
import { comparatif, trouverPosition } from '../src/noyau/details.ts';
import { libelle, messages } from '../src/ui/vueTest.ts';

test('trouve la ligne accusée, quel que soit le message de tdf', () => {
  assert.deepEqual(trouverPosition(['ft_atoi.c:34:18: runtime error: signed integer overflow']), { fichier: 'ft_atoi.c', ligne: 34 });
  assert.deepEqual(
    trouverPosition(['heap-buffer-overflow', 'pendant : strdup("a")', 'à ft_strdup.c:12 (ft_strdup)', 'alloué à ft_calloc.c:9 (ft_calloc)']),
    { fichier: 'ft_strdup.c', ligne: 12 },
  );
  assert.deepEqual(trouverPosition(['ft_itoa.c:3:1: error: unknown type name']), { fichier: 'ft_itoa.c', ligne: 3 });
  assert.equal(trouverPosition(['calloc(2, 3) doit renvoyer NULL', 'à ft_x.c (ft_x)']), undefined);
});

test('une ligne des tests de tdf n\'est pas une erreur de l\'étudiant', () => {
  assert.equal(trouverPosition(['/home/fou/testeur_des_fous/modules/libft/src/tests.c:1445:59: error: hex escape']), undefined);
  assert.equal(trouverPosition(['tdf_tests_mandatory.c:97']), undefined);
});

test('attendu et obtenu, dans toutes les formes de tdf', () => {
  const cas: [string, string, string][] = [
    ['itoa(-5) = "5", attendu "-5"', '"-5"', '"5"'],
    ['substr("a, b", 0, 2) = NULL, attendu "a,"', '"a,"', 'NULL'],
    ['isalpha(65) = 0, attendu 1 pour vrai : le sujet v1.3 exige 1', '1', '0'],
    ['strlcpy(dst, "abc", 2) renvoie 1, attendu 3', '3', '1'],
    ['strlcpy(dst, "abc", 2) : dst="ab" attendu "a"', '"a"', '"ab"'],
    ['strnstr("abc", "c", 3) -> position -1, attendu 2 (-1 = NULL)', '2', '-1'],
    ['putendl_fd("a") : reçu "a" (1 octets), attendu "a\\n"', '"a\\n"', '"a"'],
    ['split("a b", \' \') : 1 mots seulement, attendu 2', '2', '1'],
    ['putstr_fd("ab") : 1 octets écrits, attendu 2', '2', '1'],
    ['lstiter : f appelée 7 fois, attendu 8', '8', '7'],
    ['ft_printf("%u", 0u)\nattendu : "0"  ret=1\nobtenu  : "u"  ret=1', '"0"  ret=1', '"u"  ret=1'],
    ['attendu : Error sur la sortie d\'erreur et rien d\'autre · reçu sur la sortie standard : sa\\n', 'Error sur la sortie d\'erreur et rien d\'autre', 'sa\\n'],
    ['ligne 2 : attendu "b\\n", reçu NULL', '"b\\n"', 'NULL'],
  ];
  for (const [detail, attendu, obtenu] of cas) {
    assert.deepEqual(comparatif(detail), { attendu, obtenu }, detail);
  }
});

test('rien n\'est inventé quand tdf ne donne pas les deux valeurs', () => {
  assert.equal(comparatif('calloc(SIZE_MAX, SIZE_MAX) doit renvoyer NULL (dépassement de size_t)'), undefined);
  assert.equal(comparatif('lstmap avec un content NULL au milieu : attendu 2 -> 4 -> (null) -> 8 -> 10, trouvé autre chose'), undefined);
});

test('messages : le contexte d\'abord, puis une comparaison par contrôle raté', () => {
  const rate: Test = { nom: 'ft_itoa', etat: 'echec', type: 'FAUX', section: '', fauteDuTesteur: false, details: ['itoa(0) = "", attendu "0"', '... et 3 autres contrôles ratés sur 8'] };
  assert.deepEqual(messages(rate).map(({ texte }) => texte), ['FAUX : ... et 3 autres contrôles ratés sur 8', 'itoa(0) = "", attendu "0"']);
  assert.equal(messages({ ...rate, details: ['itoa(0) = "", attendu "0"'] }).length, 1);
  const ub = { ...rate, type: 'UB', details: ['ft_atoi.c:34:18: runtime error: signed integer overflow', 'pendant : atoi("9")'] };
  assert.deepEqual(messages(ub), [{ texte: 'UB ligne 34 : signed integer overflow\npendant : atoi("9")' }]);
  assert.equal(libelle(rate, { modifie: true, enChantier: false }), '❌ FAUX · modifié depuis');
  assert.equal(libelle(rate, { modifie: false, enChantier: true }), '🚧 En chantier');
  assert.equal(libelle({ ...rate, fauteDuTesteur: true }, { modifie: true, enChantier: false }), '⚠️ Pas testable ici');
  assert.equal(libelle(undefined, { modifie: false, enChantier: false }), '🃏 Pas encore testé');
});
