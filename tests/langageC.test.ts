import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nettoyer } from '../src/noyau/langageC.ts';
import { FONCTIONS_LIBFT } from '../src/noyau/libft.ts';
import { lirePrototypes, prototypesFaux, signature } from '../src/noyau/prototypes.ts';
import { appelsInterdits } from '../src/noyau/regles.ts';
import { FICHES, PROTOTYPES } from '../src/noyau/sujet.ts';

test('nettoyer garde les positions et vide commentaires et chaînes', () => {
  const source = 'a("x // \\" y"); // printf()\n/* strlen()\n*/ b(\'"\');';
  const propre = nettoyer(source);
  assert.equal(propre.length, source.length);
  assert.equal(propre.split('\n').length, 3);
  assert.doesNotMatch(propre, /printf|strlen|x|y/);
  assert.match(propre, /b\(' '\)/);
});

test('interdits : souligne l\'appel exact, pas les commentaires, les chaînes ni les déclarations', () => {
  const source = [
    '#include <stdio.h>',
    'static int\tisdigit(int c)',
    '{',
    '\treturn (c > 47 && isdigit(c));',
    '}',
    'int\tft_x(char *s)',
    '{',
    '\twrite(1, "printf(", 7);',
    '\tif (strlen(s) * aide(s))',
    '\t\treturn (printf("%s", s));',
    '\t// puts(s);',
    '\tfree(malloc(1));',
    '\treturn (0);',
    '}',
  ].join('\n');
  assert.deepEqual(appelsInterdits('libft', source), [
    { nom: 'strlen', ligne: 8, debut: 5, fin: 11 },
    { nom: 'printf', ligne: 9, debut: 10, fin: 16 },
  ]);
  assert.deepEqual(appelsInterdits('push_swap', 'int main(void)\n{\n\texit(1);\n}').length, 0);
  assert.deepEqual(appelsInterdits('gnl', 'int f(void)\n{\n\twrite(1, 0, 0);\n}').map(({ nom }) => nom), ['write']);
});

test('prototypes : trouve ceux d\'un .h et d\'un .c, même sur plusieurs lignes', () => {
  const source = '#ifndef A\n# define A\ntypedef struct s_list\n{\n\tvoid\t*content;\n}\tt_list;\n\nt_list\t*ft_lstnew(void *content);\nvoid\tft_lstiter(t_list *lst,\n\t\tvoid (*f)(void *))\n{\n\tf(lst);\n}\n';
  assert.deepEqual(lirePrototypes(source).map(({ nom, ligne, definition }) => [nom, ligne, definition]), [
    ['ft_lstnew', 7, false],
    ['ft_lstiter', 8, true],
  ]);
});

test('prototypes : les noms et l\'ordre de const ne comptent pas, les types si', () => {
  assert.equal(signature('char\t*ft_strdup(char const *chaine)'), signature('char *ft_strdup(const char *s);'));
  assert.equal(signature('void ft_striteri(char *s, void (*f)(unsigned int, char*))'), signature('void ft_striteri(char *str, void (*g)(unsigned int i, char *c));'));
  assert.equal(signature('int ft_isalpha(int)'), signature('int ft_isalpha(int c);'));
  assert.notEqual(signature('char *ft_strdup(char *s)'), signature('char *ft_strdup(const char *s);'));
  assert.notEqual(signature('int ft_strlen(const char *s)'), signature('size_t ft_strlen(const char *s);'));
  assert.notEqual(signature('void ft_putnbr_fd(long n, int fd)'), signature('void ft_putnbr_fd(int n, int fd);'));
  assert.notEqual(signature('int ft_lstsize(t_list *lst)'), signature('unsigned int ft_lstsize(t_list *lst);'));
  assert.notEqual(signature('char *ft_split(char const *s, char c)'), signature('char **ft_split(char const *s, char c);'));
});

test('prototypes : le message donne l\'attendu et le trouvé', () => {
  const [faux, ...reste] = prototypesFaux('int\tft_strlen(char *s);\nvoid\tft_bzero(void *s, size_t n);\n', PROTOTYPES.libft);
  assert.equal(reste.length, 0);
  assert.equal(faux!.ligne, 0);
  assert.match(faux!.message, /attendu : size_t ft_strlen\(const char \*s\);\ntrouvé : int ft_strlen\(char \*s\);/);
  assert.match(prototypesFaux('void *ft_memcpy(void *restrict d, const void *restrict s, size_t n);', PROTOTYPES.libft)[0]!.message, /restrict/);
});

test('sujet : une fiche pour chacune des 43 fonctions', () => {
  assert.deepEqual([...PROTOTYPES.libft.keys()].sort(), [...FONCTIONS_LIBFT].sort());
  for (const [nom, { prototype }] of FICHES) {
    assert.match(prototype, new RegExp(`\\b${nom}\\(.*\\);$`));
    assert.equal(prototypesFaux(prototype, new Map([[nom, prototype]])).length, 0);
  }
});
