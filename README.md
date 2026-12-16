# Le testeur des fous pour VS Code

Teste ta Libft fonction par fonction, vois l'erreur à la bonne ligne et garde la norme sous les yeux, sans quitter ton code. Marche aussi avec ft_printf, get_next_line et push_swap, et t'entraîne pour l'exam.

L'extension complète [le testeur des fous](https://github.com/SplatchAFK/testeur_des_fous) de Splatch : elle le lance et lit ses résultats, sans jamais le modifier.

## Utilisation

Ouvre le dossier de ton projet : l'icône en forme de bonnet de fou apparaît à gauche. Dans un projet que tdf ne teste pas (un minishell, même avec ta `libft/` dedans), l'extension reste invisible.

### Dans ton code

Au-dessus de chaque fonction de ta Libft :

| Bouton | Ce qu'il fait |
|---|---|
| 🃏 Tester | Teste cette fonction, en quelques secondes |
| ✅ OK | Elle passe |
| 🚧 En chantier | Elle n'a encore jamais réussi ses tests. Un clic montre les cas qui manquent |
| ❌ UB, ❌ FAUX... | Elle marchait et ne marche plus. Un clic ouvre le détail |
| Relancer | Reteste cette fonction, et celles qui s'en servent |
| ... · modifié depuis | Ce résultat date d'avant ta dernière modification |

Pour ft_printf, get_next_line et push_swap, le bouton est sur la fonction principale et relance tout le projet. Au-dessus du `main` de push_swap, « Voir pas à pas » montre tes piles.

- **En orange, pendant que tu écris** : les fonctions interdites par le sujet et les prototypes faux, dans les `.c` et les `.h`.
- **En rouge, après un test** (en bleu si la fonction est en chantier) : la ligne accusée par tdf (comportement indéfini, plantage, compilation), et le `malloc` jamais libéré. Le soulignement part dès que tu enregistres une modification, car la ligne a pu bouger.
- **En jaune** : les erreurs de norme, vérifiées à l'ouverture du projet et à chaque enregistrement. L'extension se sert de ta norminette, ou propose d'installer la sienne.
- **Une alerte** te prévient quand une fonction qui passait ne passe plus.

- **Mode watch** : quand tu enregistres une fonction de ta Libft, elle est retestée toute seule. Survole le score dans la barre d'état pour l'activer ou le couper.
- **Survol** : passe la souris sur une fonction du sujet pour voir ce qu'elle doit faire, son état et les cas qui échouent. Jamais la solution.
- **Header 42** : inséré dans les nouveaux fichiers créés depuis VS Code, mis à jour à l'enregistrement. `Ctrl+Alt+H` l'ajoute à un fichier existant, dans un projet testé par tdf. Ton login et ton mail viennent de tes fichiers ou des réglages. Dans un projet à deux, l'extension te demande une fois qui tu es. Si une autre extension de header est installée, elle garde la main.

### Dans le panneau du fou

L'icône en forme de bonnet de fou, à gauche, ouvre trois parties. Un clic sur une ligne mène au problème.

- **Prêt à rendre ?** : tests, norme, Makefile (règles, flags, relink), fonctions et prototypes, fichiers en trop ou oubliés, commits à pousser. Le bouton ▷ relance tous les tests.
- **Mémoire** : les fuites et les erreurs mémoire, fonction par fonction, avec la ligne du `malloc` pour la Libft.
- **Exam** : passer un examen blanc, ou s'entraîner sur un exercice.

Dans l'explorateur, les fichiers qui n'ont rien à faire dans le rendu sont en rouge avec une croix. La raison s'affiche au survol.

### Pour l'exam

**Passer un examen blanc** ouvre le vrai examshell de tdf. Règle-le, choisis « Commencer », et VS Code se range tout seul : ton fichier à gauche, le sujet à droite, l'examshell en bas, et le chrono avec ta note dans la barre d'état. `grademe`, `status` et `finish` sont aussi des boutons sous le sujet. C'est toujours tdf qui choisit les exercices, corrige et note.

Avec le réglage « Conditions réelles » de l'examshell, les suggestions sont coupées dans les fichiers de l'examen, et Copilot dans tout VS Code. Tout revient comme avant à la fin de l'examen, ou au démarrage suivant si VS Code s'est fermé au milieu.

**S'entraîner sur un exercice** ouvre la banque de tdf : choisis un exercice par son nom, son niveau ou au hasard, écris-le, puis clique sur « Corriger ».

Tes fichiers sont dans le dossier du testeur : `exam/rendu` pendant l'examen, `exam/archive` ensuite, et `banque_travail` pour la banque. Comme ce dossier est un dépôt Git, VS Code peut proposer une fois de l'ouvrir : réponds « Never ».

### push_swap pas à pas

Dans ton push_swap, « Voir pas à pas » compile une copie de ton projet et rejoue ses vrais coups sur les deux piles. Choisis 5, 100 ou 500 nombres au hasard, ou écris les tiens, change de stratégie pour comparer, et avance coup par coup avec les flèches. Le nombre de coups est comparé aux paliers de tdf.

### Dans l'onglet Tests

L'icône en forme de fiole, à gauche, montre tous les tests. Tu peux en relancer un, un groupe ou tout. Pour ne relancer que les échecs, utilise « tdf: Relancer seulement les échecs » dans la palette. Le détail est dans « Test Results » (« Résultats des tests »), en bas.

### Dans la barre d'état

| Affichage | Ce que ça veut dire |
|---|---|
| 🃏 Installer tdf | Le testeur manque : un clic le télécharge |
| 🃏 Libft · à tester | Un clic lance les tests |
| ⟳ Libft 12/43 | Tests en cours : un clic permet de les arrêter |
| 🃏 Libft 41/43 | Ton score. Survole-le pour voir les échecs, clique pour relancer |
| 🃏 Libft 41/43 ↺ | Ton code a changé depuis ce test |

À côté, « tdf » ouvre le vrai menu du testeur des fous. Survole le score pour le mode watch ou les réglages. Toutes les commandes sont dans la palette (`Cmd+Maj+P`), sous « tdf ».

Les tests lancés depuis l'extension ne rapportent ni XP ni Octets pour Libft et ft_printf : pour faire progresser ton chevalier, passe par le menu de tdf.

Il faut `bash`, `cc`, `make` et `git`, sur macOS ou Linux, et Python 3.10 ou plus pour la norminette. Sous Linux, installe VS Code avec le paquet `.deb` ou `.rpm` : la version Flatpak ne voit pas ces outils. Sous Windows, ouvre ton projet dans WSL.

### Les réglages

« Ouvrir les réglages », dans le menu `...` du panneau du fou ou dans la palette, ouvre une page où chaque fonctionnalité s'active et se coupe : mode nuit, icônes en pixels, mode watch, boutons, survol, alertes, norminette, fichiers en trop, header 42 (avec ton login) et mise à jour de tdf.

Le mode nuit et les icônes sont coupés à l'installation. Quand tu les coupes, tu retrouves ce que tu avais avant.

En haut de la page, « tdf dans ce projet » coupe l'extension pour un seul projet.

### Désinstaller

L'extension retire ce qu'elle avait installé (tdf, la norminette, ses résultats) au redémarrage de VS Code et te rend ton thème d'avant. Elle garde tes exercices d'exam, dans `~/.tdf-vscode`, et ne touche jamais à ta sauvegarde tdf. Si tu réinstalles l'extension, tu les retrouves.

tdf et la norminette prennent environ 50 Mo dans `~/.tdf-vscode`. Ce dossier est partagé par tous les VS Code du même ordinateur (Cursor, par exemple) : désinstaller l'extension d'un côté l'enlève aussi de l'autre.

## Limites connues sur macOS (tdf 3.9.0)

- **Libft** : les tests de `ft_split` ne compilent pas avec le compilateur d'Apple, donc le score s'arrête à 42/43. L'extension affiche « Pas testable ici » au lieu d'un échec.
- **get_next_line** : tdf ne peut pas lancer ses tests, car il demande une détection de fuites absente sur Mac. L'extension affiche « tests impossibles ».
- **ft_printf** : testé sans ASan, donc les fuites et les écritures hors limites ne sont pas vues.
- **push_swap** : les fuites demandent valgrind, absent sur Mac.

- **Exercices** : tdf refuse tous ceux de la banque, même justes, car il ne peut pas y chercher les fuites. L'extension affiche alors « Sorties bonnes » quand ton code donne les bons résultats. Les exercices Libft et ft_printf de la banque ne sont proposés que sous Linux. L'examen blanc, lui, marche normalement.

Le panneau Mémoire le dit quand les fuites n'ont pas été vérifiées : reteste alors sur un poste de l'école.

## Développer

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

### D'où viennent les résultats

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

## Crédits

Le testeur des fous et son fou en pixel art sont de Splatch (`romasant`), sous licence MIT. Projet étudiant non officiel, sans lien avec l'Association 42.
