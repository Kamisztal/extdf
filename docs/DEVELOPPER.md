# Développer l'extension

Il faut Node.js 22.18 ou plus récent.

1. `npm install`
2. Ouvre ce dossier dans VS Code et appuie sur `F5` : une deuxième fenêtre s'ouvre avec l'extension.
3. Dans cette fenêtre, ouvre ta Libft.

Le code est recompilé à chaque enregistrement : `Cmd+R` dans la deuxième fenêtre recharge l'extension. `npm run verif` lance les types, ESLint, les tests et la compilation. `npm run test:vscode` essaie l'extension dans un vrai VS Code, avec un profil jetable.

```text
src/
├── extension.ts     point d'entrée : crée les objets et les commandes
├── reglages.ts      lire et changer les réglages
├── controleur.ts    relie le projet ouvert, tdf et l'affichage
├── installateur.ts  installe et met à jour tdf et la norminette
├── noyau/           reconnaître un projet, comprendre un .res et la norminette
├── tdf/             lancer tdf et la norminette, garder les résultats
└── ui/              onglet Tests, panneau du fou, boutons, soulignements, header, survol, barre d'état
    ├── reglages/    page de réglages
    ├── exam/        examen blanc, banque d'exercices et page du sujet
    └── piles/       push_swap pas à pas
media/               styles et scripts de ces trois pages
themes/              couleurs « Nuit des fous » et icônes en pixels
ressources/
├── traceur.c        retrouve la ligne des malloc jamais libérés
├── desinstaller.js  fait le ménage après la désinstallation
└── c-exam.*         le C sans suggestions des conditions réelles
```

`noyau/` et `tdf/` n'importent jamais `vscode` (ESLint le vérifie) : ils se testent avec `node --test`.

## D'où viennent les résultats

| Module | Lancé depuis l'extension | Depuis le menu de tdf |
|---|---|---|
| Libft | `run.sh libft -k --audit`, puis `results` dans le dossier de build | `~/.testeur_des_fous/derniere/libft.res` |
| ft_printf | `run.sh printf --machine FICHIER` | `~/.testeur_des_fous/derniere/printf.res` |
| get_next_line, push_swap | `~/.testeur_des_fous/derniere/<module>.res` | le même fichier |

Sans son interface, tdf n'écrit ni `libft.res` ni `printf.res`. C'est pour cela que l'extension les prend à la source et garde sa propre copie, par projet, dans `~/.tdf-vscode/resultats`. Elle n'écrit jamais dans `~/.testeur_des_fous`.

Quand tu testes quelques fonctions seulement (`run.sh libft atoi`), `noyau/fusion.ts` range leur résultat dans le dernier score complet et note leur date sur une ligne `V`. Les lignes `O` retiennent les fonctions qui ont déjà réussi une fois : les autres sont « en chantier ».

Deux ajouts de l'extension dans sa copie du résultat de la Libft :

- les lignes `A` viennent de `--audit` : Makefile, relink, README ;
- les lignes `M` viennent de `ressources/traceur.c`. Quand tdf annonce une fuite, l'extension recompile les tests de tdf avec ce traceur, dans un dossier temporaire, et note la pile d'appels de chaque `malloc` jamais libéré.
