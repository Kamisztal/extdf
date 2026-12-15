# Historique

## 0.3.2

- Thème « Nuit des fous », aux couleurs du menu de tdf, et icônes de fichiers en pixels. Les deux sont en option : rien ne change à l'installation.

## 0.3.1

- Plus de bandeau rouge dans le code de la Libft : un clic sur l'état de la fonction ouvre sa bulle de détail.
- « 🚧 En chantier » pour une fonction qui n'a encore jamais réussi ses tests. Le rouge est gardé pour celles qui marchaient.
- Fonctions interdites et prototypes faux en orange.
- Un nouveau fichier oublié dans le Makefile est signalé en orange, sans soulignement.

## 0.3.0

- Mode watch : la fonction enregistrée est retestée toute seule.
- Fuites soulignées sur la ligne du `malloc`, et panneau Mémoire.
- Panneau « Prêt à rendre ? » : tests, norme, Makefile, code et fichiers, avec un lien vers chaque problème.
- Fonctions interdites et prototypes faux soulignés pendant la frappe.
- Fichiers en trop en rouge dans l'explorateur.
- Header 42 inséré et mis à jour.
- Survol d'une fonction : le sujet, l'état et les cas qui échouent.

## 0.2.0

- Onglet Tests : chaque fonction de la Libft, chaque catégorie de ft_printf et chaque contrôle de get_next_line et push_swap.
- Relance une fonction, un groupe ou seulement les échecs. Le score complet reste à jour.
- Boutons au-dessus des fonctions : état du test et « Relancer ».
- Attendu et obtenu côte à côte, quand tdf donne les deux.
- Ligne accusée par tdf soulignée en rouge.
- Norminette en direct, avec installation en un clic si elle manque.
- Alerte quand une fonction qui passait ne passe plus.

## 0.1.0

- Reconnaît le projet ouvert : Libft, ft_printf, get_next_line ou push_swap.
- Trouve le testeur des fous, ou l'installe et le met à jour dans `~/.tdf-vscode`.
- Score dans la barre d'état, avec le détail des échecs au survol. Un clic relance les tests.
- Signale quand le code a changé depuis le dernier test.
- Reprend les résultats obtenus depuis le menu de tdf.
- Bouton qui ouvre le menu de tdf dans un onglet.
