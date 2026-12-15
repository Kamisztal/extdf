G	fichier en trop à la racine : itoaexam.c (interdit dans le rendu)
S	vérification des 43 prototypes
P	isalpha	warn	ft_isalpha.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	isdigit	warn	ft_isdigit.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	isalnum	warn	ft_isalnum.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	isascii	warn	ft_isascii.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	isprint	warn	ft_isprint.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	strlen	warn	ft_strlen.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	memset	warn	ft_memset.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	bzero	warn	ft_bzero.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	memcpy	warn	ft_memcpy.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	memmove	warn	ft_memmove.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	strlcpy	warn	ft_strlcpy.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	strlcat	warn	ft_strlcat.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	toupper	warn	ft_toupper.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	tolower	warn	ft_tolower.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	strchr	warn	ft_strchr.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	strrchr	warn	ft_strrchr.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	strncmp	warn	ft_strncmp.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	memchr	warn	ft_memchr.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	memcmp	warn	ft_memcmp.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	strnstr	warn	ft_strnstr.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	atoi	warn	ft_atoi.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	calloc	warn	ft_calloc.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	strdup	warn	ft_strdup.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	substr	warn	ft_substr.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	strjoin	warn	ft_strjoin.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	strtrim	warn	ft_strtrim.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	split	warn	ft_split.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	itoa	warn	ft_itoa.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	strmapi	warn	ft_strmapi.c : <stdio.h> inclus pour rien : aucune de ses fonctions ni de ses types n'est utilisé
P	striteri	ok	
P	putchar_fd	ok	
P	putstr_fd	ok	
P	putendl_fd	ok	
P	putnbr_fd	ok	
P	lstnew	ok	
P	lstadd_front	ok	
P	lstsize	ok	
P	lstlast	ok	
P	lstadd_back	ok	
P	lstdelone	ok	
P	lstclear	ok	
P	lstiter	ok	
P	lstmap	ok	
G	itoaexam.c : n'inclut aucun .h du projet : si son prototype change, rien ne le compare au .h
PD
S	compilation de tes fonctions avec address,undefined
S	test de ft_isalpha
T	isalpha	ok	257	0
S	test de ft_isdigit
T	isdigit	ok	257	0
S	test de ft_isalnum
T	isalnum	ok	257	0
S	test de ft_isascii
T	isascii	ok	257	0
S	test de ft_isprint
T	isprint	ok	257	0
S	test de ft_strlen
T	strlen	ok	79	12
S	test de ft_memset
T	memset	ok	1693	2
S	test de ft_bzero
T	bzero	ok	111	0
S	test de ft_memcpy
T	memcpy	ok	260	0
S	test de ft_memmove
T	memmove	ok	4651	3
S	test de ft_strlcpy
T	strlcpy	ok	134	0
S	test de ft_strlcat
T	strlcat	ok	2002	5
S	test de ft_toupper
T	toupper	ok	257	0
S	test de ft_tolower
T	tolower	ok	257	0
S	test de ft_strchr
T	strchr	ok	9010	11
S	test de ft_strrchr
T	strrchr	ok	9010	11
S	test de ft_strncmp
T	strncmp	ok	2250	4
S	test de ft_memchr
T	memchr	ok	18921	11
S	test de ft_memcmp
T	memcmp	ok	90	0
S	test de ft_strnstr
T	strnstr	ok	1485	4
S	test de ft_atoi
T	atoi	ub	0	0	ft_atoi.c:34:18: runtime error: signed integer overflow: 2147483640 + 8 cannot be represented in type 'int'	pendant : atoi("-2147483648")
S	test de ft_calloc
T	calloc	ko	64	24	calloc(SIZE_MAX, SIZE_MAX) doit renvoyer NULL (dépassement de size_t)	calloc(SIZE_MAX/2+1, 2 : le produit fait 0) doit renvoyer NULL (dépassement de size_t)	calloc(2, SIZE_MAX/2+1 : le produit fait 0) doit renvoyer NULL (dépassement de size_t)	calloc(2^32, 2^32 : le produit fait 0) doit renvoyer NULL (dépassement de size_t)
S	test de ft_strdup
T	strdup	ok	20	1
S	test de ft_substr
T	substr	ok	1494	6
S	test de ft_strjoin
T	strjoin	ok	149	2
S	test de ft_strtrim
T	strtrim	ok	2570	9
S	test de ft_split
T	split	build	0	0	/home/fou/testeur_des_fous/modules/libft/src/tests.c:1445:59: error: hex escape sequence out of range	/home/fou/testeur_des_fous/modules/libft/src/tests.c:1445:83: error: hex escape sequence out of range	/home/fou/testeur_des_fous/modules/libft/src/tests.c:1459:18: error: invalid application of 'sizeof' to an incomplete type 'const t_scase[]' (aka 'const struct s_scase[]')
S	test de ft_itoa
T	itoa	ok	22266	34
S	test de ft_strmapi
T	strmapi	ok	8	0
S	test de ft_striteri
T	striteri	ok	7	0
S	test de ft_putchar_fd
T	putchar_fd	ok	5	1
S	test de ft_putstr_fd
T	putstr_fd	ok	8	223
S	test de ft_putendl_fd
T	putendl_fd	ok	5	1
S	test de ft_putnbr_fd
T	putnbr_fd	ok	4207	567
S	test de ft_lstnew
T	lstnew	ok	6	0
S	test de ft_lstadd_front
T	lstadd_front	ok	3	0
S	test de ft_lstsize
T	lstsize	ok	52	7
S	test de ft_lstlast
T	lstlast	ok	21	0
S	test de ft_lstadd_back
T	lstadd_back	ok	2	0
S	test de ft_lstdelone
T	lstdelone	ok	4	0
S	test de ft_lstclear
T	lstclear	ok	9	7
S	test de ft_lstiter
T	lstiter	ok	3	0
S	test de ft_lstmap
T	lstmap	ok	18	0
S	norminette
A	warn	norminette introuvable : la Norme n'est PAS vérifiée	installe-la : python3 -m pip install --user norminette
G	norminette introuvable : la Norme n'est pas vérifiée (python3 -m pip install --user norminette)
S	terminé
END
