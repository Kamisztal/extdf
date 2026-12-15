S	Rendu · ce que le sujet demande
L	OK	Makefile : NAME, all, clean, fclean, re		
L	OK	Makefile : -Wall -Wextra -Werror		
L	NOTE	norminette introuvable : la Norme n'est pas vérifiée	python3 -m pip install --user norminette	
L	KO	README.md à la racine	le sujet (chapitre 7) le demande	
L	OK	aucun fichier parasite dans le rendu		
S	Compilation
L	OK	make construit push_swap		
L	OK	fonctions externes : read, write, malloc, free, exit		
L	OK	aucune variable globale		
L	NOTE	variable static hors des fonctions : ltmp1 ltmp2 	le sujet interdit les variables globales : une static de fichier en est une pour beaucoup de correcteurs, sauf si elle est const	
S	Arguments et erreurs
L	OK	sans argument : n'affiche rien		
L	KO	pas un entier : 0 one 2 3	attendu : Error sur la sortie d'erreur et rien d'autre · reçu sur la sortie standard : sa\n	
L	KO	pas un entier : 1 2a 3	attendu : Error sur la sortie d'erreur et rien d'autre · reçu sur la sortie standard : sa\n	
L	KO	pas un entier : 4.2	attendu : Error sur la sortie d'erreur et rien d'autre · reçu sur la sortie standard : sa\n	
L	KO	signe seul : +	attendu : Error sur la sortie d'erreur et rien d'autre · reçu sur la sortie standard : sa\n	
L	KO	signe seul : -	attendu : Error sur la sortie d'erreur et rien d'autre · reçu sur la sortie standard : sa\n	
L	KO	doublon : 3 2 3	attendu : Error sur la sortie d'erreur et rien d'autre · reçu sur la sortie standard : sa\n	
L	KO	doublon loin l'un de l'autre	attendu : Error sur la sortie d'erreur et rien d'autre · reçu sur la sortie standard : sa\n	
L	KO	hors int : 2147483648	attendu : Error sur la sortie d'erreur et rien d'autre · reçu sur la sortie standard : sa\n	
L	KO	hors int : -2147483649	attendu : Error sur la sortie d'erreur et rien d'autre · reçu sur la sortie standard : sa\n	
L	KO	hors int : 99999999999999999999	attendu : Error sur la sortie d'erreur et rien d'autre · reçu sur la sortie standard : sa\n	
L	KO	hors int qui revient dans int : 4294967297	attendu : Error sur la sortie d'erreur et rien d'autre · reçu sur la sortie standard : sa\n	
L	KO	limites de int : 2147483647 -2147483648 0	à la fin, la pile a n'est pas triée : 2147483647 est avant 0 (position 2)	r1
L	INFO	argument vide : ""	sortie : sa\n  · le sujet ne tranche pas : sache l'expliquer en correction	
L	INFO	tous les nombres dans un seul argument : "3 2 1"	sortie : sa\n  · le sujet ne tranche pas : sache l'expliquer en correction	
L	INFO	signe plus : +5 3	ton programme trie (1 coups) · le sujet ne tranche pas : sache l'expliquer en correction	
L	INFO	-0 et 0 : doublon ou pas ?	ton programme trie (1 coups) · le sujet ne tranche pas : sache l'expliquer en correction	
L	INFO	option inconnue : --vite 3 2 1	sortie : sa\n  · le sujet ne tranche pas : sache l'expliquer en correction	
S	Déjà trié : rien à afficher
L	KO	42 : aucun coup	1 coup(s) affichés alors que la pile est déjà triée : le sujet veut la plus petite liste possible	
L	KO	1 2 3 : aucun coup	1 coup(s) affichés alors que la pile est déjà triée : le sujet veut la plus petite liste possible	
L	KO	-5 0 7 12 : aucun coup	1 coup(s) affichés alors que la pile est déjà triée : le sujet veut la plus petite liste possible	
L	KO	1 2 3 … 100 : aucun coup	1 coup(s) affichés alors que la pile est déjà triée : le sujet veut la plus petite liste possible	
L	NOTE	1 2 3 4 5 avec une stratégie forcée : des coups inutiles	 --simple (1) --medium (1) --complex (1)	
S	Petites piles : tous les ordres possibles
L	OK	2 nombres : 1 coup(s)		
L	KO	3 nombres : les 6 ordres	-4 -1 2 · à la fin, la pile a n'est pas triée : -1 est avant -4 (position 1)	r1
L	KO	4 nombres : les 24 ordres	-4 -1 2 5 · à la fin, la pile a n'est pas triée : -1 est avant -4 (position 1)	r1
L	KO	5 nombres : les 120 ordres	-4 -1 2 5 8 · à la fin, la pile a n'est pas triée : -1 est avant -4 (position 1)	r1
L	INFO	petites piles : le sujet ne fixe pas de limite de coups	beaucoup de correcteurs attendent 3 coups au plus pour 3 nombres et 12 pour 5 : vise ces valeurs	
S	100 nombres au hasard · 100 essais
L	KO	100 nombres : 100 essai(s) mal triés sur 100	à la fin, la pile a n'est pas triée : 1221582271 est avant -249689485 (position 4)	r1
S	500 nombres au hasard · 50 essais
L	KO	500 nombres : 50 essai(s) mal triés sur 50	à la fin, la pile a n'est pas triée : 213049370 est avant -1087537690 (position 1)	r1
S	Sélecteur de stratégie
L	KO	--simple : 5 nombres	à la fin, la pile a n'est pas triée : 180784486 est avant -1645734715 (position 2)	r1
L	KO	--medium : 5 nombres	à la fin, la pile a n'est pas triée : 180784486 est avant -1645734715 (position 2)	r1
L	KO	--complex : 5 nombres	à la fin, la pile a n'est pas triée : 180784486 est avant -1645734715 (position 2)	r1
L	KO	--adaptive : 5 nombres	à la fin, la pile a n'est pas triée : 180784486 est avant -1645734715 (position 2)	r1
S	Toutes les tailles : de 1 à 50 nombres
L	KO	sans option : 2 nombres	à la fin, la pile a n'est pas triée : -214670027 est avant -1022763469 (position 1)	r1
L	KO	--simple : 2 nombres	à la fin, la pile a n'est pas triée : -214670027 est avant -1022763469 (position 1)	r1
L	KO	--medium : 2 nombres	à la fin, la pile a n'est pas triée : -214670027 est avant -1022763469 (position 1)	r1
L	KO	--complex : 2 nombres	à la fin, la pile a n'est pas triée : -214670027 est avant -1022763469 (position 1)	r1
L	KO	--adaptive : 2 nombres	à la fin, la pile a n'est pas triée : -214670027 est avant -1022763469 (position 1)	r1
S	Grandes piles particulières
L	KO	pile à l'envers : 100 … 1	à la fin, la pile a n'est pas triée : 100 est avant 98 (position 2)	r1
L	KO	pile à l'envers : 500 … 1	à la fin, la pile a n'est pas triée : 500 est avant 498 (position 2)	r1
L	KO	1000 nombres au hasard	à la fin, la pile a n'est pas triée : -487566046 est avant -1509258776 (position 1)	r1
S	Mode --bench
L	OK	sans --bench : rien sur la sortie d'erreur		
L	KO	--bench : 100 nombres	avec --bench, les coups doivent rester seuls sur la sortie standard · à la fin, la pile a n'est pas triée : -1355362807 est avant -1799958273 (position 1)	
L	KO	--bench --simple : 500 nombres	avec --bench, les coups doivent rester seuls sur la sortie standard · à la fin, la pile a n'est pas triée : 962384182 est avant -1838256078 (position 3)	
L	NOTE	options dans l'autre ordre : --adaptive --bench	le sujet ne fixe pas l'ordre des options, mais un correcteur peut l'essayer	
S	Mode adaptatif : seuils de désordre
L	KO	désordre 10 % : O(n²)	la pile n'est pas triée : à la fin, la pile a n'est pas triée : -1864800474 est avant -1880430551 (position 1)	r1
L	KO	désordre 35 % : O(n√n)	la pile n'est pas triée : à la fin, la pile a n'est pas triée : -1107121506 est avant -1289337886 (position 1)	r1
L	KO	désordre 80 % : O(n log n)	la pile n'est pas triée : à la fin, la pile a n'est pas triée : 611586807 est avant -364316397 (position 1)	r1
L	KO	désordre 20 % pile (2 1 3 5 4) : O(n√n)	la pile n'est pas triée : à la fin, la pile a n'est pas triée : 5 est avant 4 (position 4)	r1
L	KO	désordre 50 % pile (4 3 1 2 5) : O(n log n)	la pile n'est pas triée : à la fin, la pile a n'est pas triée : 4 est avant 1 (position 2)	r1
L	KO	désordre 100 % (5 4 3 2 1) : O(n log n)	la pile n'est pas triée : à la fin, la pile a n'est pas triée : 5 est avant 3 (position 2)	r1
S	Mémoire
L	NOTE	valgrind introuvable : fuites non vérifiées	installe valgrind pour ce test	
S	Makefile
L	OK	pas de relink : un 2e make ne recompile rien		
L	OK	make fclean : push_swap et les .o supprimés		
L	OK	make re reconstruit push_swap		
F	12	42	11	/home/fou/projets/push_swap
