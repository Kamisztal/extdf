# Le testeur des fous pour VS Code

Teste ta Libft fonction par fonction, vois l'erreur à la bonne ligne et garde la norme sous les yeux, sans quitter ton code. Marche aussi avec ft_printf, get_next_line et push_swap.

L'extension complète [le testeur des fous](https://github.com/SplatchAFK/testeur_des_fous) de Splatch : elle le lance et lit ses résultats, sans jamais le modifier.

## Utilisation

### Dans ton code

Au-dessus de chaque fonction de ta Libft :

| Bouton | Ce qu'il fait |
|---|---|
| 🃏 Tester | Teste cette fonction, en quelques secondes |
| ✅ OK | Elle passe |
| ❌ UB, ❌ FAUX... | Un clic ouvre le détail, avec l'attendu et l'obtenu quand tdf les donne |
| Relancer | Reteste cette fonction, et celles qui s'en servent |
| ... · modifié depuis | Ce résultat date d'avant ta dernière modification |

Pour ft_printf, get_next_line et push_swap, le bouton est sur la fonction principale et relance tout le projet.

- **En rouge** : la ligne accusée par tdf (comportement indéfini, plantage, compilation). Le soulignement part dès que tu enregistres une modification, car la ligne a pu bouger.
- **En jaune** : les erreurs de norme, vérifiées à l'ouverture du projet et à chaque enregistrement. L'extension se sert de ta norminette, ou propose d'installer la sienne.
- **Une alerte** te prévient quand une fonction qui passait ne passe plus.

### Dans l'onglet Tests

L'icône en forme de fiole, à gauche, montre tous les tests. Tu peux en relancer un, un groupe, tout, ou seulement les échecs avec le premier bouton en haut du panneau. Le détail est dans « Test Results » (« Résultats des tests »), en bas.

### Dans la barre d'état

| Affichage | Ce que ça veut dire |
|---|---|
| 🃏 Installer tdf | Le testeur manque : un clic le télécharge |
| 🃏 Libft · à tester | Un clic lance les tests |
| ⟳ Libft 12/43 | Tests en cours : un clic permet de les arrêter |
| 🃏 Libft 41/43 | Ton score. Survole-le pour voir les échecs, clique pour relancer |
| 🃏 Libft 41/43 ↺ | Ton code a changé depuis ce test |

Le bouton terminal, à côté, ouvre le vrai menu de tdf. Toutes les commandes sont dans la palette (`Cmd+Maj+P`), sous « tdf ».

Les tests lancés depuis l'extension ne rapportent ni XP ni Octets pour Libft et ft_printf : pour faire progresser ton chevalier, passe par le menu de tdf.

Il faut `bash`, `cc`, `make` et `git`, sur macOS ou Linux, et Python 3.10 ou plus pour la norminette. Sous Windows, ouvre ton projet dans WSL.

## Limites connues sur macOS (tdf 3.9.0)

- **Libft** : les tests de `ft_split` ne compilent pas avec le compilateur d'Apple, donc le score s'arrête à 42/43. L'extension affiche « Pas testable ici » au lieu d'un échec.
- **get_next_line** : tdf ne peut pas lancer ses tests, car il demande une détection de fuites absente sur Mac. L'extension affiche « tests impossibles ».
- **ft_printf** : testé sans ASan. Le traceur mémoire de tdf reste actif.

## Développer

Il faut Node.js 22.18 ou plus récent.

1. `npm install`
2. Ouvre ce dossier dans VS Code et appuie sur `F5` : une deuxième fenêtre s'ouvre avec l'extension.
3. Dans cette fenêtre, ouvre ta Libft.

Le code est recompilé à chaque enregistrement : `Cmd+R` dans la deuxième fenêtre recharge l'extension. `npm run verif` lance les types, ESLint, les tests et la compilation.

```text
src/
├── extension.ts     point d'entrée : crée les objets et les commandes
├── controleur.ts    relie le projet ouvert, tdf et l'affichage
├── installateur.ts  installe et met à jour tdf et la norminette
├── noyau/           reconnaître un projet, comprendre un .res et la norminette
├── tdf/             lancer tdf et la norminette, garder les résultats
└── ui/              onglet Tests, boutons, soulignements, barre d'état, terminal
```

`noyau/` et `tdf/` n'importent jamais `vscode` (ESLint le vérifie) : ils se testent avec `node --test`.

### D'où viennent les résultats

| Module | Lancé depuis l'extension | Depuis le menu de tdf |
|---|---|---|
| Libft | `run.sh libft -k`, puis `results` dans le dossier de build | `~/.testeur_des_fous/derniere/libft.res` |
| ft_printf | `run.sh printf --machine FICHIER` | `~/.testeur_des_fous/derniere/printf.res` |
| get_next_line, push_swap | `~/.testeur_des_fous/derniere/<module>.res` | le même fichier |

Sans son interface, tdf n'écrit ni `libft.res` ni `printf.res`. C'est pour cela que l'extension les prend à la source et garde sa propre copie, par projet, dans `~/.tdf-vscode/resultats`. Elle n'écrit jamais dans `~/.testeur_des_fous`.

Quand tu testes quelques fonctions seulement (`run.sh libft atoi`), `noyau/fusion.ts` range leur résultat dans le dernier score complet et note leur date sur une ligne `V`.

## Crédits

Le testeur des fous et son fou en pixel art sont de Splatch (`romasant`), sous licence MIT. Projet étudiant non officiel, sans lien avec l'Association 42.
