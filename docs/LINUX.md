# Essai de tdf-vscode 1.0.0 sous Linux

Essai fait le 16/12 sur une machine Linux neuve, comme un étudiant qui installe le `.vsix` pour la première fois. Rien n'a été modifié dans le dossier de Patrick ni dans le dépôt de tdf : les correctifs proposés sont prototypés à part, dans `prototypes/`, avec leurs tests.

## La machine

| | |
|---|---|
| Système | Ubuntu 24.04, utilisateur sans `sudo` (`etudiant`), comme à 42 |
| VS Code | 1.151.0 (paquet `.deb` de Microsoft), lancé pour de vrai à l'écran (Xvfb), pilotage à la souris et au clavier |
| Outils | gcc 13, clang, make, git, valgrind 3.22, Python 3.13, norminette 3.3.60 |
| tdf | 3.9.0, installé par l'extension elle-même |
| Projets d'essai | une Libft, un ft_printf, un get_next_line et un push_swap écrits pour l'occasion, avec des erreurs mises exprès |

## Résumé

**L'extension marche bien sous Linux.** Tout ce qui ne marchait pas sur Mac marche ici : les tests de `ft_split` compilent, get_next_line est testé, la banque d'exercices corrige avec la vérification des fuites, et l'examshell démarre du premier coup.

J'ai trouvé **14 problèmes**. Un seul est grave, une perte de travail de l'étudiant (n°1). Trois sont importants (n°2 à 4). Les autres sont des finitions.

## Ce qui a été essayé, et le résultat

| Fonction | Résultat sous Linux |
|---|---|
| Installation de tdf au premier clic (« Installer tdf ») | ✅ 20 s, clone léger (`--depth 1`) dans `~/.tdf-vscode` |
| Détection du projet (Libft, ft_printf, get_next_line, push_swap) | ✅ les 4 |
| Rien hors 42 : un minishell avec `libft/` dedans, un dossier web | ✅ aucune icône, aucun soulignement, aucun bouton |
| Libft : tests complets | ✅ 43/43 en 7 s, `ft_split` testé normalement |
| Boutons au-dessus des fonctions (🃏 Tester, ✅ OK, 🚧 En chantier, ❌ CRASH, « modifié depuis ») | ✅ |
| Survol d'une fonction (sujet, état, cas qui échoue) | ✅ |
| Mode watch (enregistrer relance la fonction) | ✅ 2 s ; 4 enregistrements rapides : les 3 premiers tests s'arrêtent proprement, aucun processus orphelin |
| Alerte « Cassé » quand une fonction qui passait casse | ✅ |
| Soulignement de la ligne fautive (UB, crash, fuite) | ✅ |
| Fuites : ligne du `malloc` (ASan + traceur) | ✅ « ft_strtrim.c ligne 23 · 2 571 blocs » |
| Fonctions interdites (printf, memcpy…) | ✅ à l'ouverture et pendant la frappe, ⚠️ voir n°3 |
| Norminette en direct | ✅ |
| Header 42 : insertion (`Ctrl+Alt+H`) et mise à jour à l'enregistrement | ✅ ⚠️ voir n°8 |
| Panneau « Prêt à rendre ? » (tests, norme, Makefile, code, fichiers) | ✅ ⚠️ voir n°2 |
| Fichiers en trop en rouge dans l'explorateur (`a.out`, `brouillon.txt`) | ✅ avec la raison au survol |
| Onglet Tests natif | ✅ |
| ft_printf | ✅ 15/15 avec les sanitizers (sur Mac : sans) |
| get_next_line | ✅ 32/35, les 3 échecs sont vrais (header, README, un `malloc` qui échoue) |
| push_swap : tests, valgrind | ✅ 63/67 en 25 s, fuites vérifiées avec valgrind |
| push_swap pas à pas (5, 100, 500 nombres, mes nombres) | ✅ ⚠️ voir n°10 |
| Examen blanc : réglages, cinématique, mise en page (code à gauche, sujet à droite, examshell en bas), chrono et note dans la barre d'état, grademe, finish | ✅ correction avec ASan, UBSan et fuites ⚠️ voir n°4 |
| Banque d'exercices : choisir, écrire, « Corriger » | ✅ SUCCESS avec vérification des fuites (sur Mac : refusé) |
| Norminette absente : proposition puis installation dans `~/.tdf-vscode/norminette` | ✅ 30 s ⚠️ voir n°7 |
| Mise à jour de tdf (commande) | ✅ |
| Réglages, mode nuit, icônes en pixels | ✅ |
| Chemin avec espaces, accents et parenthèses (`~/mes projets/été/libft (copie)`) | ✅ 43/43 |
| Désinstallation | ⚠️ voir n°1 et n°5 |

## Problèmes trouvés, du plus grave au plus léger

### 1. Désinstaller puis réinstaller efface les exercices de l'étudiant — grave

**Ce qu'on voit.** On désinstalle : l'extension garde exprès `exam/` et `banque_travail/` (c'est écrit dans le README). On réinstalle et on clique sur « Installer tdf » : les deux dossiers ont disparu.

**Cause.** `installateur.ts > installer()` clone tdf dans un dossier temporaire, puis fait `rmSync(dossierClone, { recursive: true })` avant de mettre le clone neuf à sa place. Le dossier supprimé contenait le travail gardé.

**Correctif.** Avant de supprimer l'ancien dossier, déplacer `exam/` et `banque_travail/` dans le clone neuf (ils sont dans le `.gitignore` de tdf, donc aucun conflit). Prototype : `prototypes/garder-travail.js`, testé par `tests/garder-travail.test.js` (2/2). Mettre la liste `['exam', 'banque_travail']` dans un seul module partagé avec `ressources/desinstaller.js`.

### 2. « Prêt à rendre » : un fichier supprimé apparaît « jamais compilé par le Makefile » — important

**Ce qu'on voit.** On renomme `ft_lstnew_bonus.c` en `ft_lstnew.c` (ou on supprime un fichier) sans commiter : le panneau affiche 9 erreurs « ft_lst…_bonus.c jamais compilé par le Makefile » pour des fichiers qui n'existent plus.

**Cause.** La liste des fichiers vient de `git ls-files -z`, qui garde les fichiers supprimés du disque tant que la suppression n'est pas commitée.

**Correctif.** Retirer de la liste ceux de `git ls-files -z --deleted`. Prototype : `prototypes/fichiers-supprimes.js`, testé sur un vrai dépôt git (1/1).

### 3. Un fichier changé hors de VS Code n'est pas revérifié — important

**Ce qu'on voit.** On ajoute un `printf` dans `ft_putstr_fd.c` depuis le terminal (ou avec `git pull`, `git checkout`, vim) : rien n'est souligné et « Prêt à rendre › Code » reste vert. Il faut recharger la fenêtre ou taper dans le fichier pour que ça se mette à jour. Sous Linux, beaucoup d'étudiants de 42 passent par le terminal et vim.

**Cause.** L'extension écoute seulement `onDidSaveTextDocument`, `onDidChangeTextDocument` et les créations, suppressions et renommages faits dans VS Code. Il n'y a aucun `createFileSystemWatcher`.

**Correctif.** Un seul observateur, regroupé pour ne pas relancer 40 fois de suite :

```ts
const observateur = vscode.workspace.createFileSystemWatcher(
  new vscode.RelativePattern(projet.uri, '**/{*.c,*.h,Makefile}'),
);
const revoir = regrouper(500, () => this.toutRevoir()); // relecture, norminette, fichiers en trop
observateur.onDidChange(revoir);
observateur.onDidCreate(revoir);
observateur.onDidDelete(revoir);
contexte.subscriptions.push(observateur);
```

Cela corrige aussi une partie du n°2 (le fichier supprimé dans le terminal disparaît de la liste).

### 4. Examen en conditions réelles : Copilot reste à portée de main — important

**Ce qu'on voit.** Dans un exercice vide de l'examen, VS Code affiche « Generate code (Ctrl+I), or select a language » dans l'éditeur, et `Ctrl+I` ouvre le chat de Copilot dans le fichier. Une petite étoile Copilot apparaît aussi à côté des soulignements, et l'infobulle d'un test qui échoue propose « Fix Test Failure ».

**Cause.** `workbench.editor.empty.hint` et le chat en ligne ne dépendent pas du langage, donc le langage « C (conditions d'examen) » ne les coupe pas.

**Correctif.** Pendant un examen en conditions réelles, écrire dans les réglages de l'espace de travail `"workbench.editor.empty.hint": "hidden"` et `"chat.disableAIFeatures": true`, et les remettre comme avant à la fin (comme le fait déjà `apparence.ts` pour le thème). En dehors de l'examen, rien à faire : c'est VS Code.

### 5. La désinstallation laisse une virgule en trop dans settings.json

**Ce qu'on voit.** Après la désinstallation, `settings.json` se termine par `"tdf.email": "…",}`. VS Code le lit encore mais le signale comme une erreur dans le fichier.

**Cause.** `desinstaller.js > rendreLApparence()` retire la ligne du thème avec la virgule qui la suit. Quand le thème et les icônes sont les dernières lignes, il n'y a pas de virgule après, et celle d'avant reste.

**Correctif.** Retirer la virgule qui suit, ou à défaut celle qui précède. Prototype : `prototypes/desinstaller.js` (4/4 tests ; l'original rate le cas « thème et icônes en dernier »). Sinon, la bibliothèque `jsonc-parser` de Microsoft (`modify` puis `applyEdits`) fait ça proprement, et esbuild l'intègre au bundle.

### 6. VS Code installé en Flatpak (non testé, à prévoir)

Sur beaucoup de PC Linux, VS Code vient de Flatpak. Dans ce cas, l'extension tourne dans le bac à sable Flatpak et ne voit ni `cc`, ni `make`, ni `valgrind`. Correctif : si `process.env.FLATPAK_ID` existe, afficher un message clair (« Installe VS Code depuis le paquet .deb ou snap ») au lieu d'échecs de compilation incompréhensibles.

### 7. Norminette : installation impossible sans le module venv

L'extension installe la norminette dans un `venv`. Sur Ubuntu, `venv` demande le paquet `python3-venv`, qu'un étudiant ne peut pas installer sans `sudo`. Le message actuel (« il faut Python 3.10 ou plus récent, avec le module venv ») ne dit pas quoi faire. Correctif : essayer `python3 -m venv --without-pip` puis `python3 -m pip --python <venv>/bin/python install norminette`, et sinon expliquer que la norminette est déjà installée sur les postes de 42. À vérifier sur un vrai poste de l'école.

### 8. Header 42 : le login est demandé alors que Linux le connaît

À la première insertion, l'extension demande le login dans un champ vide. Sur les PC de 42 sous Linux, `$USER` est le login, et `git config user.email` est souvent déjà rempli. Correctif : préremplir le champ avec `os.userInfo().username` et le mail avec `git config user.email` (ou `login@student.42.fr`). L'étudiant n'a plus qu'à valider avec Entrée.

### 9. Le journal est en morceaux et plein de codes couleur

Dans « Voir le journal », les lignes de tdf sont coupées au milieu (les cadres `╭──╮` sont sur plusieurs entrées), et ft_printf et get_next_line laissent des codes comme `[1;32mOK[0m`. Cause : chaque morceau lu sur la sortie de tdf devient une entrée du journal. Correctif : recoller les lignes et retirer les couleurs avant d'écrire. Prototype : `prototypes/journal-lignes.js` (2/2 tests).

### 10. push_swap pas à pas : des chiffres se perdent pendant la lecture (à confirmer)

Pendant que les piles s'animent, les premiers caractères tapés dans le champ des nombres se perdent (« 5 4 3 2 1 8 » devient « 4 3 2 1 8 »). À l'arrêt, tout marche. Je n'ai pas trouvé la cause dans `media/piles/page.js`, et ça peut venir de mon outil de frappe automatique. À vérifier à la main : cliquer dans le champ pendant la lecture et taper vite.

### 11. Barre d'état : rouge dès le premier test pour get_next_line et push_swap

Au premier test, « Libft 33/43 » reste neutre (règle : rouge seulement pour une régression), mais « get_next_line 32/35 » et « push_swap 63/67 » sont en rouge alors qu'ils n'ont jamais réussi. Correctif : appliquer la même règle à tous les modules.

### 12. Le titre du panneau devient « Prêt À Rendre ? »

VS Code met une majuscule à chaque mot des titres de vue dans la barre latérale, donc « Prêt à rendre ? » devient « Prêt À Rendre ? » et « Le testeur des fous » devient « Le Testeur Des Fous ». Correctif possible : un titre d'un seul mot (« Rendu ? ») ou accepter.

### 13. Une copie de push_swap reste dans /tmp

`/tmp/tdf-vscode-piles-XXXX` reste quand VS Code est fermé de force. Correctif : au démarrage, supprimer les dossiers `/tmp/tdf-vscode-*` de l'utilisateur vieux de plus d'un jour.

### 14. Notification de la norminette invisible au démarrage

La proposition « La norminette n'est pas installée… Installer » arrive pendant le chargement de la fenêtre et part directement dans la cloche des notifications, sans s'afficher. Un étudiant ne la voit pas. Correctif : la montrer après le premier enregistrement d'un fichier, ou ajouter une ligne « Norme : norminette absente, l'installer » dans « Prêt à rendre », qui existe déjà sous la forme `"absente"` dans le code.

## Ce qui n'a pas pu être essayé

- **Les sources TypeScript** : le Mac n'était pas joignable pendant l'essai. J'ai lu le bundle `dist/extension.js` (remis en forme), et les numéros de ligne ci-dessus renvoient aux noms de fonctions plutôt qu'aux fichiers. La relecture complète du code est faite dans l'autre fil.
- **Un vrai poste de 42** (Ubuntu 22.04, home en réseau, quota disque) : l'extension prend 52 Mo dans `~/.tdf-vscode` (tdf 38 Mo, norminette 14 Mo). Sur un home de 5 Go, ça passe, mais c'est à garder en tête.
- **Remote SSH, WSL, Flatpak, snap.**

## Rejouer l'essai

```bash
# Linux, sans sudo pour l'extension
code --install-extension tdf-vscode-1.0.0.vsix
code ~/projets/libft          # « Installer tdf » dans la barre d'état, puis « Lancer les tests »
node --test prototypes/tests/*.test.js   # les correctifs prototypés : 9 tests
```
