<p align="center">
  <img src="docs/images/accueil.png" alt="Le testeur des fous pour VS Code" width="860">
</p>

**Teste ta Libft fonction par fonction, vois l'erreur à la bonne ligne et garde la norme sous les yeux, sans quitter ton code.** Marche aussi avec ft_printf, get_next_line et push_swap, et t'entraîne pour l'exam.

Cette extension est le copilote du [testeur des fous](https://github.com/SplatchAFK/testeur_des_fous) (tdf), créé par **Splatch** pour les étudiants de 42. C'est toujours tdf qui teste, corrige et note : l'extension le lance, lit ses résultats et les montre là où tu écris ton code. Elle ne le modifie jamais et ne donne aucune solution.

## Dans ton code

![Survol de ft_atoi : ce que demande le sujet, son état et le cas qui échoue](docs/images/survol.png)

- **Au-dessus de chaque fonction** de ta Libft, un bouton 🃏 Tester. Quelques secondes plus tard, tu sais si elle passe (✅), si elle est encore en chantier (🚧) ou si elle marchait et ne marche plus (❌).
- **Au survol** : ce que demande le sujet, les fonctions autorisées et les cas qui échouent. Jamais la solution.
- **À la bonne ligne** : le comportement indéfini, le plantage, le `malloc` jamais libéré, les fonctions interdites, les prototypes faux et les erreurs de norme.
- **Mode watch** : tu enregistres une fonction de ta Libft, elle est retestée toute seule.
- **Header 42** ajouté aux nouveaux fichiers et mis à jour à l'enregistrement.

## Prêt à rendre ?

![Le panneau Prêt à rendre, la mémoire, et l'alerte quand une fonction casse](docs/images/pret-a-rendre.png)

Avant de pousser, le panneau du fou fait le tour : tests, norme, Makefile (règles, flags, relink), fonctions et prototypes, fichiers en trop ou oubliés, commits à pousser. Un clic sur une ligne mène au problème. Si une fonction qui passait ne passe plus, une alerte te prévient.

## Pour l'exam

![Examen blanc : ton code à gauche, le sujet à droite, l'examshell en bas](docs/images/examen-blanc.png)

**Passer un examen blanc** ouvre le vrai examshell de tdf et range VS Code tout seul : ton fichier à gauche, le sujet à droite, l'examshell en bas, le chrono et ta note dans la barre d'état. En **conditions réelles**, les suggestions et Copilot sont coupés pendant l'examen, puis remis comme avant.

**S'entraîner sur un exercice** ouvre la banque de tdf : choisis un exercice par son nom, son niveau ou au hasard, écris-le, puis clique sur « Corriger ».

<p align="center">
  <img src="docs/images/banque.png" alt="Banque d'exercices : le sujet de ft_swap et le verdict de tdf" width="520">
</p>

## push_swap pas à pas

![Les deux piles de push_swap, rejouées coup par coup](docs/images/push-swap.png)

Ton push_swap rejoue ses vrais coups sur les deux piles, avec 5, 100 ou 500 nombres, ou les tiens. Avance coup par coup, change de stratégie pour comparer, et situe ton nombre de coups par rapport aux paliers de tdf.

## À ton goût

![La page de réglages, avec le thème Nuit des fous](docs/images/reglages.png)

Chaque fonctionnalité se coupe dans une page de réglages aux couleurs de tdf. Le thème **Nuit des fous** et les **icônes en pixels** sont en option : rien ne change à l'installation.

## Pour commencer

1. Installe l'extension.
2. Ouvre le dossier de ta Libft, de ton ft_printf, de ton get_next_line ou de ton push_swap.
3. Clique sur **🃏 Installer tdf** dans la barre d'état si le testeur n'est pas encore là. L'extension le télécharge dans son propre dossier et le tient à jour.

Dans un projet que tdf ne teste pas, l'extension reste invisible. Le bouton « tdf » de la barre d'état ouvre le vrai menu du testeur des fous.

Il faut `bash`, `cc`, `make` et `git`, et Python 3.10 ou plus pour la norminette.

| Système | Ce qui marche |
|---|---|
| Linux | Tout. Installe VS Code avec le paquet `.deb` ou `.rpm`, pas Flatpak |
| macOS | Presque tout. Avec tdf 3.9.0, get_next_line et `ft_split` ne peuvent pas être testés, et les fuites ne sont vérifiées que pour la Libft |
| Windows | Ouvre ton projet dans WSL |

Pour aller plus loin : [le guide complet](docs/GUIDE.md), avec le détail des [limites sur macOS](docs/GUIDE.md#limites-connues-sur-macos-tdf-390), et [comment développer l'extension](docs/DEVELOPPER.md).

## Crédits

Le testeur des fous, ses tests, ses sujets et son fou en pixel art sont l'œuvre de **Splatch** (`romasant`), sous licence MIT. Le nom et l'univers sont repris avec son accord.

Un souci avec l'extension ? [Ouvre une issue](https://github.com/Kamisztal/extdf/issues).

Extension par Kamisztal, sous licence MIT. Projet étudiant non officiel, sans lien avec l'Association 42.
