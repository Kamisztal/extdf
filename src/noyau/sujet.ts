import type { Module } from './projet.ts';

/**
 * Ce que le sujet demande pour chaque fonction, en une ou deux phrases. Jamais comment l'écrire :
 * une fiche dit le résultat attendu et les cas à ne pas oublier, pas la méthode.
 */
export interface Fiche {
  prototype: string;
  texte: string;
  /** Fonctions externes autorisées pour celle-ci. Absent : aucune. */
  autorisees?: string[];
}

const FICHES_LIBFT: Record<string, Fiche> = {
  ft_isalpha: { prototype: 'int ft_isalpha(int c);', texte: 'Dit si `c` est une lettre, majuscule ou minuscule. Rend 0 si ce n\'est pas le cas, autre chose sinon.' },
  ft_isdigit: { prototype: 'int ft_isdigit(int c);', texte: 'Dit si `c` est un chiffre de 0 à 9. Rend 0 si ce n\'est pas le cas, autre chose sinon.' },
  ft_isalnum: { prototype: 'int ft_isalnum(int c);', texte: 'Dit si `c` est une lettre ou un chiffre. Rend 0 si ce n\'est pas le cas, autre chose sinon.' },
  ft_isascii: { prototype: 'int ft_isascii(int c);', texte: 'Dit si `c` fait partie de la table ASCII, de 0 à 127.' },
  ft_isprint: { prototype: 'int ft_isprint(int c);', texte: 'Dit si `c` est affichable, espace compris.' },
  ft_strlen: { prototype: 'size_t ft_strlen(const char *s);', texte: 'Rend la longueur de `s`, sans compter le `\\0` final.' },
  ft_memset: { prototype: 'void *ft_memset(void *s, int c, size_t n);', texte: 'Remplit les `n` premiers octets de `s` avec l\'octet `c`. Rend `s`.' },
  ft_bzero: { prototype: 'void ft_bzero(void *s, size_t n);', texte: 'Met à zéro les `n` premiers octets de `s`. Ne fait rien si `n` vaut 0.' },
  ft_memcpy: { prototype: 'void *ft_memcpy(void *dest, const void *src, size_t n);', texte: 'Copie `n` octets de `src` vers `dest`. Les deux zones ne se chevauchent pas. Rend `dest`.' },
  ft_memmove: { prototype: 'void *ft_memmove(void *dest, const void *src, size_t n);', texte: 'Copie `n` octets de `src` vers `dest`, même quand les deux zones se chevauchent. Rend `dest`.' },
  ft_strlcpy: { prototype: 'size_t ft_strlcpy(char *dst, const char *src, size_t size);', texte: 'Copie `src` dans `dst`, qui a `size` octets en tout, et termine par `\\0` si `size` n\'est pas 0. Rend la longueur de `src`.' },
  ft_strlcat: { prototype: 'size_t ft_strlcat(char *dst, const char *src, size_t size);', texte: 'Ajoute `src` à la fin de `dst`, qui a `size` octets en tout, et termine par `\\0` s\'il y a la place. Rend la longueur qu\'elle a essayé de créer. Pense au cas où `dst` remplit déjà `size`.' },
  ft_toupper: { prototype: 'int ft_toupper(int c);', texte: 'Rend la majuscule de `c` si c\'est une minuscule, sinon `c` sans changement.' },
  ft_tolower: { prototype: 'int ft_tolower(int c);', texte: 'Rend la minuscule de `c` si c\'est une majuscule, sinon `c` sans changement.' },
  ft_strchr: { prototype: 'char *ft_strchr(const char *s, int c);', texte: 'Rend l\'adresse du premier `c` dans `s`, ou `NULL` s\'il n\'y est pas. Chercher `\\0` est permis : il fait partie de la chaîne.' },
  ft_strrchr: { prototype: 'char *ft_strrchr(const char *s, int c);', texte: 'Rend l\'adresse du dernier `c` dans `s`, ou `NULL` s\'il n\'y est pas. Chercher `\\0` est permis : il fait partie de la chaîne.' },
  ft_strncmp: { prototype: 'int ft_strncmp(const char *s1, const char *s2, size_t n);', texte: 'Compare au plus `n` caractères. Rend un nombre négatif, nul ou positif selon l\'ordre. Les caractères se comparent comme des `unsigned char`.' },
  ft_memchr: { prototype: 'void *ft_memchr(const void *s, int c, size_t n);', texte: 'Rend l\'adresse du premier octet `c` dans les `n` premiers octets de `s`, ou `NULL`. Un `\\0` n\'arrête pas la recherche.' },
  ft_memcmp: { prototype: 'int ft_memcmp(const void *s1, const void *s2, size_t n);', texte: 'Compare les `n` premiers octets, vus comme des `unsigned char`. Un `\\0` n\'arrête pas la comparaison.' },
  ft_strnstr: { prototype: 'char *ft_strnstr(const char *big, const char *little, size_t len);', texte: 'Cherche `little` en entier dans les `len` premiers caractères de `big`. Rend son adresse, ou `NULL`. Si `little` est vide, rend `big`.' },
  ft_atoi: { prototype: 'int ft_atoi(const char *nptr);', texte: 'Transforme le début de la chaîne en nombre : des espaces, un seul signe, puis des chiffres. S\'arrête au premier caractère qui n\'est pas un chiffre.' },
  ft_calloc: { prototype: 'void *ft_calloc(size_t nmemb, size_t size);', texte: 'Réserve de la place pour `nmemb` éléments de `size` octets, remplie de zéros. Rend `NULL` si le total ne tient pas dans un `size_t`. Si un des deux vaut 0, rend un pointeur que `free` accepte.', autorisees: ['malloc'] },
  ft_strdup: { prototype: 'char *ft_strdup(const char *s);', texte: 'Rend une copie de `s` dans une nouvelle zone mémoire, ou `NULL` si l\'allocation échoue.', autorisees: ['malloc'] },
  ft_substr: { prototype: 'char *ft_substr(char const *s, unsigned int start, size_t len);', texte: 'Rend une nouvelle chaîne : au plus `len` caractères de `s`, à partir de l\'indice `start`. Pense à un `start` après la fin de `s`, et à un `len` trop grand.', autorisees: ['malloc'] },
  ft_strjoin: { prototype: 'char *ft_strjoin(char const *s1, char const *s2);', texte: 'Rend une nouvelle chaîne : `s1` suivie de `s2`.', autorisees: ['malloc'] },
  ft_strtrim: { prototype: 'char *ft_strtrim(char const *s1, char const *set);', texte: 'Rend une copie de `s1` sans les caractères de `set` au début et à la fin. Ceux du milieu restent.', autorisees: ['malloc'] },
  ft_split: { prototype: 'char **ft_split(char const *s, char c);', texte: 'Découpe `s` avec le séparateur `c`. Rend un tableau de nouvelles chaînes, terminé par `NULL`. Si une allocation échoue, rien ne doit fuir.', autorisees: ['malloc', 'free'] },
  ft_itoa: { prototype: 'char *ft_itoa(int n);', texte: 'Rend une nouvelle chaîne qui représente `n`. Les nombres négatifs doivent marcher, le plus petit `int` aussi.', autorisees: ['malloc'] },
  ft_strmapi: { prototype: 'char *ft_strmapi(char const *s, char (*f)(unsigned int, char));', texte: 'Rend une nouvelle chaîne, faite des résultats de `f` sur chaque caractère de `s`. `f` reçoit l\'indice puis le caractère.', autorisees: ['malloc'] },
  ft_striteri: { prototype: 'void ft_striteri(char *s, void (*f)(unsigned int, char *));', texte: 'Applique `f` à chaque caractère de `s`. `f` reçoit l\'indice et l\'adresse du caractère, qu\'elle peut modifier.' },
  ft_putchar_fd: { prototype: 'void ft_putchar_fd(char c, int fd);', texte: 'Écrit le caractère `c` sur `fd`.', autorisees: ['write'] },
  ft_putstr_fd: { prototype: 'void ft_putstr_fd(char *s, int fd);', texte: 'Écrit la chaîne `s` sur `fd`.', autorisees: ['write'] },
  ft_putendl_fd: { prototype: 'void ft_putendl_fd(char *s, int fd);', texte: 'Écrit la chaîne `s` sur `fd`, puis un retour à la ligne.', autorisees: ['write'] },
  ft_putnbr_fd: { prototype: 'void ft_putnbr_fd(int n, int fd);', texte: 'Écrit le nombre `n` sur `fd`. Les nombres négatifs doivent marcher, le plus petit `int` aussi.', autorisees: ['write'] },
  ft_lstnew: { prototype: 't_list *ft_lstnew(void *content);', texte: 'Rend un nouveau maillon : son contenu est `content`, son `next` vaut `NULL`.', autorisees: ['malloc'] },
  ft_lstadd_front: { prototype: 'void ft_lstadd_front(t_list **lst, t_list *new);', texte: 'Ajoute le maillon `new` au début de la liste.' },
  ft_lstsize: { prototype: 'unsigned int ft_lstsize(t_list *lst);', texte: 'Rend le nombre de maillons de la liste.' },
  ft_lstlast: { prototype: 't_list *ft_lstlast(t_list *lst);', texte: 'Rend le dernier maillon de la liste. Pense à la liste vide.' },
  ft_lstadd_back: { prototype: 'void ft_lstadd_back(t_list **lst, t_list *new);', texte: 'Ajoute le maillon `new` à la fin de la liste. Pense à la liste vide.' },
  ft_lstdelone: { prototype: 'void ft_lstdelone(t_list *lst, void (*del)(void *));', texte: 'Libère le contenu du maillon avec `del`, puis le maillon. Le maillon suivant n\'est pas libéré.', autorisees: ['free'] },
  ft_lstclear: { prototype: 'void ft_lstclear(t_list **lst, void (*del)(void *));', texte: 'Libère ce maillon et tous les suivants, avec `del` et `free`. Le pointeur de la liste vaut `NULL` à la fin.', autorisees: ['free'] },
  ft_lstiter: { prototype: 'void ft_lstiter(t_list *lst, void (*f)(void *));', texte: 'Applique `f` au contenu de chaque maillon.' },
  ft_lstmap: { prototype: 't_list *ft_lstmap(t_list *lst, void *(*f)(void *), void (*del)(void *));', texte: 'Rend une nouvelle liste, faite des résultats de `f` sur chaque contenu. Si une allocation échoue, rien ne doit fuir : `del` sert à cela.', autorisees: ['malloc', 'free'] },
};

const FICHE_PRINTF: Fiche = {
  prototype: 'int ft_printf(const char *, ...);',
  texte: 'Écrit comme `printf`, avec les conversions `c s p d i u x X %`. Rend le nombre de caractères écrits. Pas besoin de gérer le buffer de `printf`.',
  autorisees: ['malloc', 'free', 'write', 'va_start', 'va_arg', 'va_copy', 'va_end'],
};

const FICHE_GNL: Fiche = {
  prototype: 'char *get_next_line(int fd);',
  texte: 'Rend la prochaine ligne lue sur `fd`, avec son `\\n` s\'il existe. Rend `NULL` à la fin du fichier ou en cas d\'erreur. Doit marcher avec n\'importe quel `BUFFER_SIZE`.',
  autorisees: ['read', 'malloc', 'free'],
};

export const FICHES: ReadonlyMap<string, Fiche> = new Map([
  ...Object.entries(FICHES_LIBFT),
  ['ft_printf', FICHE_PRINTF],
  ['get_next_line', FICHE_GNL],
]);

function prototypes(fiches: [string, Fiche][]): ReadonlyMap<string, string> {
  return new Map(fiches.map(([nom, { prototype }]) => [nom, prototype]));
}

/** Les prototypes imposés dans chaque projet. push_swap n'en impose aucun. */
export const PROTOTYPES: Record<Module, ReadonlyMap<string, string>> = {
  libft: prototypes(Object.entries(FICHES_LIBFT)),
  printf: prototypes([['ft_printf', FICHE_PRINTF]]),
  gnl: prototypes([['get_next_line', FICHE_GNL]]),
  push_swap: new Map(),
};
