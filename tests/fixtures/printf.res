S	OK	Makefile (règles, NAME, flags, cc, ar, relink, clean/fclean/re)	
S	OK	ft_printf.h et prototype	
S	OK	includes : chaque fichier trouve ses .h (2 fichiers)	
S	OK	aucun fichier parasite dans le rendu	
S	KO	README.md absent à la racine (sujet, chapitre 5)	
S	OK	fonctions externes (nm) : seulement write/malloc/free	
S	..	norminette non installée : vérification de la norme ignorée	
S	~~	lib non instrumentée	(sources introuvables pour : )
D	les erreurs mémoire seront moins bien localisées
C	c	%c  caractères	27	0	0
C	s	%s  chaînes	25	0	0
K	p	sortie différente de printf		26	
C	p	%p  pointeurs (NULL : glibc "(nil)", macOS "0x0")	0	26	0
C	d	%d  entiers signés	33	0	0
C	i	%i  entiers signés	33	0	0
K	u	sortie différente de printf		22	
C	u	%u  entiers non signés	0	22	0
K	x	sortie différente de printf		30	
C	x	%x  hexadécimal minuscule	0	30	0
K	X	sortie différente de printf		29	
C	X	%X  hexadécimal MAJUSCULE	0	29	0
C	%	%  pourcent	15	0	0
K	mix	sortie différente de printf		7	
K	mix	CRASH 		2	accès mémoire invalide : teste les retours de malloc / les pointeurs NULL avant de les utiliser (regarde la ligne indiquée)
C	mix	mélanges, format vide/long	12	9	0
K	ret	sortie différente de printf		3	
C	ret	valeur de retour (avec \\0, gros volumes)	11	3	0
C	limites	bonus · cas limites (NULL, % final, conversion inconnue)	7	0	8
C	write	bonus · write en échec (fd fermé, /dev/full) : retour -1	12	0	9
C	malloc	malloc qui échoue (chaque malloc, un par un)	14	0	0
P	stress	0	10000
P	stress	229	10000
P	stress	10000	10000
K	stress	sortie différente de printf		120	
K	stress	CRASH 		25	accès mémoire invalide : teste les retours de malloc / les pointeurs NULL avant de les utiliser (regarde la ligne indiquée)
C	stress	stress aléatoire : 10000 appels, graine 205999155	90	146	0
T	none	279	265	17
