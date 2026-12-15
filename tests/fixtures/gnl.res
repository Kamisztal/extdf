S	Rendu · ce que le sujet demande
L	OK	get_next_line.c à la racine	
L	OK	get_next_line_utils.c à la racine	
L	OK	get_next_line.h à la racine	
L	OK	prototype de get_next_line dans get_next_line.h	
L	OK	includes : get_next_line.c, get_next_line_utils.c et get_next_line.h trouvent leurs .h	
L	OK	compile sans -D BUFFER_SIZE (cc -Wall -Wextra -Werror)	
L	OK	fonctions externes : seulement read, malloc et free	
L	OK	aucune variable globale (les static sont permises)	
L	NOTE	norminette introuvable : la Norme n'est pas vérifiée	python3 -m pip install --user norminette
L	KO	README.md à la racine	le sujet (chapitre 5) le demande
L	OK	aucun fichier parasite dans le rendu	
S	BUFFER_SIZE=0 et négatif : renvoyer NULL
L	KO	BUFFER_SIZE=0 : plantage ou boucle	selon des étudiants, la moulinette teste ce cas et attend NULL, sans plantage
L	KO	BUFFER_SIZE=-1 : plantage ou boucle	selon des étudiants, la moulinette teste ce cas et attend NULL, sans plantage
F	9	3	1	1 2 7 42 1024 9999 10000000	/home/fou/projets/get_next_line
