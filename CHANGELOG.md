# Historique

## 1.0.0

Nouveau :

- Examen blanc : le vrai examshell de tdf, avec le sujet à côté du code, le chrono dans la barre d'état et des conditions réelles sans suggestions.
- Banque d'exercices de tdf : choisir, écrire, corriger, sans quitter VS Code.
- push_swap pas à pas : les deux piles animées, coup par coup, avec le nombre de coups.
- « tdf dans ce projet » : couper l'extension pour un seul projet.

Plus discret :

- Rien ne s'active en dehors d'un projet testé par tdf, même quand un autre projet contient ta `libft/`.
- Une seule case dans la barre d'état. Le menu de tdf, le mode watch et les réglages sont dans sa bulle.
- Pas de doublon si une autre extension souligne déjà la norme ou gère déjà le header.

Corrigé :

- Header 42 : le login du binôme n'est plus pris pour le tien, et la sauvegarde automatique ne change plus la date sans arrêt.
- Un testeur déjà cloné à côté du projet est utilisé, et une version trop ancienne est signalée.
- Sous Windows sans WSL, l'extension explique quoi faire.
- Désinstaller retire tdf et la norminette de l'extension, et rend le thème d'avant.

## 0.3.3

- Page de réglages dans le style de tdf : chaque fonctionnalité se coupe, avec une explication. Bouton engrenage du panneau du fou, ou « tdf: Ouvrir les réglages ».
- La norminette ne revoit que les fichiers qui ont changé.
- Mode watch : enregistrer de nouveau arrête le test en cours et repart avec le nouveau code.
- Corrigé : retester une seule fonction ne fait plus oublier les contrôles du Makefile dans « Prêt à rendre ? ».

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
