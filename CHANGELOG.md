# Historique

## 1.0.2

- Première version publiée sur le Marketplace, sous l'éditeur Kamisztal. Si tu avais installé une version d'essai par fichier `.vsix`, désinstalle-la d'abord.
- Nouvelle icône « Nuit des fous » et nouvelle page de présentation. Le guide complet est dans `docs/GUIDE.md`.

## 1.0.1

- Le bouton « tdf » est de retour dans la barre d'état : il ouvre le menu du testeur des fous.

Corrigé :

- Réinstaller tdf après une désinstallation garde tes exercices d'exam et de la banque.
- get_next_line et push_swap : un ancien résultat, ou celui d'un autre projet, ne peut plus s'afficher comme neuf quand tdf s'arrête trop tôt.
- Les tests n'attendent plus la mise à jour de tdf quand le réseau est lent. Un tdf qui ne peut plus se mettre à jour le dit et se réinstalle d'un clic.
- Conditions réelles : Copilot est coupé partout pendant l'examen (discussion, Ctrl+I, « Generate code »), puis remis comme avant.
- Un fichier changé par le terminal, git ou vim est revérifié tout de suite. Un fichier supprimé n'est plus « jamais compilé par le Makefile ».
- S'il manque `cc`, `make` ou `git`, ou si VS Code vient de Flatpak, l'extension dit quoi faire.
- Un testeur trouvé à côté du projet n'est lancé qu'avec ton accord.
- Une question fermée sans répondre (installer tdf, la norminette) revient la fois d'après. « Norme : norminette absente » s'installe d'un clic.
- Barre d'état : rouge seulement quand quelque chose est cassé, aussi pour ft_printf, get_next_line et push_swap.
- Header 42 : le login et le mail sont déjà remplis quand l'ordinateur les connaît.
- push_swap pas à pas : les nombres tapés pendant un lancement ne sont plus effacés.
- Le journal est lisible : des lignes entières, sans codes de couleur.
- Désinstaller ne laisse plus de virgule en trop dans `settings.json`, et rend aussi le thème des profils de VS Code.
- Fermer VS Code pendant un test arrête tout de suite les programmes lancés, et les vieux dossiers temporaires sont effacés.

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
