# Audit de tdf-vscode 1.0.0

16/12, relecture complète du code livré + essai réel sous Linux. **Aucun code n'a été modifié.**

## Comment cet audit a été fait

- **Code relu** : tout ce que contient `tdf-vscode-1.0.0.vsix`, c'est-à-dire ce que les étudiants installeront : `dist/extension.js` (5 900 lignes une fois remis en forme), `package.json`, `media/`, `ressources/` (traceur.c, desinstaller.js), `themes/`.
- **Pourquoi pas les `.ts`** : le Mac ne répondait plus au moment de l'audit. Chaque constat donne donc **l'endroit dans le code** (fichier du README + fonction) et **un texte à chercher** (`Cmd+Maj+F`) pour tomber dessus tout de suite.
- **Essai Linux** : Ubuntu 24.04 (proche des postes 42), gcc 13, Python 3.13, valgrind. tdf 3.9.0 cloné depuis GitHub, une Libft complète écrite pour l'occasion (avec une fuite exprès dans `ft_strdup`), et **exactement les commandes que lance l'extension** (mêmes options, même `TMPDIR`, mêmes variables).

## En bref

| | Nombre | À faire |
|---|---|---|
| 🔴 Important | 3 | avant de publier |
| 🟠 Moyen | 9 | v1.0.1 |
| 🟢 Mineur | 8 | quand il y a le temps |

Le code est propre et bien pensé. Aucune faille de sécurité grave : pas d'injection shell, pages web verrouillées, messages des pages vérifiés. Les vrais risques sont des cas où **l'extension affiche un résultat faux sans le dire**, et des **messages peu clairs sur un Linux fraîchement installé**.

---

## Essai Linux : ce qui marche

| Étape | Résultat |
|---|---|
| `run.sh libft -k --audit --projet …` (comme l'extension) | ✅ 13 s, `results` bien écrit dans `$TMPDIR/testeur_des_fous.*`, lignes `T`, `P`, `A`, `END` conformes à ce que lit l'extension |
| Fuite détectée par tdf | ✅ `T strdup leak …` |
| Traceur de fuites (`ressources/traceur.c`) | ✅ compile avec gcc + ASan, sans l'option Mac `-Wl,-U`, et trouve `ft_strdup.c:4` (et `ft_itoa.c:4` via `ft_strdup`). Le code retour 1 est bien toléré. ⚠️ voir constat 🟠 4 |
| Norminette (venv + pip, comme l'extension) | ✅ norminette 3.3.60, `-f json` donne des chemins absolus, comme attendu |
| Banque : `--banque-liste` | ✅ 58 exam, 21 libft, 16 printf, 16 noël |
| Banque : `--banque-ouvrir` puis `--banque-corriger` (ft_strlen juste) | ✅ **SUCCESS**, « mémoire : propre (ASan, UBSan, fuites) ». Sous Linux, le contournement « Sorties bonnes » du Mac n'est pas nécessaire. |
| Examshell : `--liste` | ✅ code 0 |

Pas testé ici (pas de VS Code dans ce conteneur) : l'interface elle-même. L'autre fil fait l'essai complet sous Linux.

---

## 🔴 Important

### 1. get_next_line et push_swap : un vieux résultat peut s'afficher comme neuf

**Où** : `src/tdf/` (lancement des tests), fonction qui choisit où lire le résultat. Chercher : `"derniere", \`${` ou `resultat: () =>`.

**Le problème** : pour gnl et push_swap, l'extension lance tdf puis lit `~/.testeur_des_fous/derniere/<module>.res`. Elle vérifie seulement que le fichier est « terminé » (ligne `F`). Si tdf s'arrête **avant** de vider ce fichier (vérifié dans `modules/gnl/run.sh` : le test des outils `cc make awk sed grep nm tar` fait `exit 1` avant), le code retour vaut 1, ce que l'extension accepte, et elle affiche **le résultat précédent**, qui peut venir **d'un autre projet** (le gnl d'un ami testé depuis le menu, par exemple).

**Correction** : noter l'heure avant de lancer, puis n'accepter le fichier que si les deux conditions sont vraies :
```ts
const debut = Date.now();
// … après le lancement :
const fiche = statSync(fichier);
if (fiche.mtimeMs < debut || cheminDuProjet(contenu) !== projet.chemin) {
  throw new Error("tdf n'a pas écrit de résultat pour ce projet (voir le journal)");
}
```
`cheminDuProjet` existe déjà : c'est la fonction qui lit le dernier champ de la ligne `F` (utilisée par `MaisonTdf.derniere`, chercher `.find(([e]) => e === "F")`).

### 2. Une mise à jour de tdf bloquée bloque tous les tests

**Où** : `src/installateur.ts`, `mettreAJour` (chercher `"pull", "--quiet", "--ff-only"`) et `pret()`.

**Le problème** : `git pull` est lancé **sans délai maximum ni moyen de l'arrêter**. Et chaque lancement de tests commence par `await this.installateur.pret()`, qui attend la mise à jour en cours. Avec un réseau lent, un proxy d'école ou le Wi-Fi qui saute, le premier test de la journée peut attendre une à deux minutes sans rien afficher.

**Correction** :
- donner un délai à git : `execFile('git', args, { timeout: 30_000, signal })`, et `GIT_HTTP_LOW_SPEED_LIMIT=1000` + `GIT_HTTP_LOW_SPEED_TIME=15` dans l'environnement ;
- dans `pret()`, n'attendre la mise à jour **que** si la version installée est trop vieille (`Wr`). Sinon, les tests partent avec la version actuelle et la mise à jour finit en fond.

### 3. Linux fraîchement installé : messages bruts quand un outil manque

**Où** : `src/installateur.ts` (clone), `src/tdf/norminette.ts` (chercher `il faut Python 3.10`), lancement des tests.

**Le problème**, très probable chez les étudiants qui codent sur leur PC perso :
- sans `git` : « L'installation du testeur a échoué : spawn git ENOENT » ;
- sans `cc`/`make` : le test échoue avec « tdf s'est arrêté avant la fin (code 1) », la vraie raison n'est que dans le journal ;
- sur Ubuntu/Debian, `python3-venv` n'est pas installé par défaut : le message dit « il faut Python 3.10 ou plus récent, avec le module venv » sans dire comment l'avoir ;
- **VS Code installé en Flatpak** (fréquent sur Fedora, Mint, Pop!_OS) : VS Code tourne dans une boîte qui ne voit ni `cc`, ni `make`, ni la norminette de l'ordinateur. Tout échoue, sans explication.

**Correction** : une petite vérification au premier lancement, qui affiche **une seule** notification claire :
```ts
const manque = ['git', 'cc', 'make', 'bash'].filter((outil) => !trouverDansLePath(outil));
if (process.env.FLATPAK_ID) { /* « VS Code est en Flatpak : installe la version .deb/.rpm ou celle du site » */ }
if (manque.length) { /* « Il manque : cc, make. Sur Ubuntu : sudo apt install build-essential git » */ }
```
Pour la norminette, ajouter au message : « Sur Ubuntu ou Debian : `sudo apt install python3-venv` ». Préciser que sur les postes 42 tout est déjà là.

---

## 🟠 Moyen

### 4. Traceur de fuites : une fonction de la libc se glisse dans la pile d'appels sous Linux

**Où** : `ressources/traceur.c`, fonction `situer_appel` (chercher `strstr(fichier, ".c:")`).

**Constaté sous Linux** : la sortie du traceur contient `ft_strdup.c:4:ft_strdup	libc-start.c:360:__libc_start_main_impl`. Sur Ubuntu, la glibc a ses infos de débogage, donc `libc-start.c` passe le filtre « c'est un .c qui n'est pas tests.c ». Aujourd'hui l'affichage n'est pas faux (l'extension ne garde que les fichiers du projet), mais deux fuites identiques peuvent être comptées à part, et la bulle peut finir par afficher « en passant par __libc_start_main_impl ».

**Correction** : passer le dossier du projet au traceur (`-DTDF_PROJET="..."`) et ne garder que les chemins complets qui commencent par lui. Plus simple encore : ignorer les noms qui commencent par `libc` ou `__`.

### 5. Ça rame un peu sur les gros projets pendant la frappe

**Où** : `src/controleur.ts`, `surFrappe` → `relireLeCode`, et `rafraichir` → `photographier`.

**Le problème** :
- à chaque pause de frappe (300 ms), **tous** les `.c` et `.h` du projet sont relus et analysés, en synchrone, pour les fonctions interdites et les prototypes. Sur un push_swap avec sa libft (≈ 100 fichiers), ça fait 100 lectures disque sur le fil de l'extension à chaque pause ;
- à **chaque changement d'onglet**, l'extension reparcourt tout le dossier (`te()`), relit le `.res`, et relit les fichiers de la Libft pour trouver les définitions.

**Correction** : garder en mémoire le contenu analysé de chaque fichier avec sa date (`mtimeMs`). Pendant la frappe, ne réanalyser **que** le document modifié. Au changement d'onglet, ne rien recalculer si le projet n'a pas changé.

### 6. Un testeur trouvé à côté du projet est lancé sans garde-fou

**Où** : `src/installateur.ts`, `trouver()` (chercher `"testeur_des_fous")` avec `dirname`).

**Le problème** : si aucun tdf n'est installé, l'extension prend `testeur_des_fous/` à côté du projet ou dans son dossier parent, et exécute son `run.sh`. La confiance de VS Code (workspace trust) couvre le dossier ouvert, **pas son parent**. Un dossier `~/Téléchargements/testeur_des_fous` piégé serait exécuté si quelqu'un y ouvre une Libft. Peu probable, mais facile à fermer.

**Correction** : avant d'utiliser un testeur trouvé de cette façon, demander une fois « Utiliser le testeur trouvé dans … ? » et retenir la réponse, ou bien vérifier que c'est un dépôt git dont l'origine est `SplatchAFK/testeur_des_fous`.

### 7. Désinstallation : le thème d'avant n'est pas rendu avec les profils VS Code, ni en Remote/WSL

**Où** : `src/ui/apparence.ts`, chercher `"settings.json"` (fonction qui remonte de deux dossiers depuis `globalStorageUri`).

**Le problème** : le chemin du `settings.json` est deviné. Il est juste pour le profil par défaut sur la machine locale. Avec un **profil VS Code** (`User/profiles/<id>/settings.json`) ou en **Remote SSH / WSL** (le chemin noté est celui du serveur distant, alors que les réglages sont sur l'ordinateur), `desinstaller.js` ne trouve pas le réglage. VS Code reprend alors son thème par défaut, pas celui d'avant.

**Correction** : ne noter le fichier que si `vscode.env.remoteName` est vide. Pour les profils, la seule API fiable reste `workspace.getConfiguration` pendant que l'extension tourne : proposer de remettre le thème d'avant **quand on coupe le mode nuit** (c'est déjà fait), et dire dans le README que la désinstallation ne sait pas le faire avec un profil.

### 8. Fenêtre fermée pendant un test : tdf peut continuer en fond

**Où** : `src/tdf/` (fonction qui lance `bash` avec `detached: true`, chercher `"SIGKILL"`), et `Exercices.lancer` (chercher `AbortSignal.timeout`).

**Le problème** : à l'arrêt, l'extension envoie `SIGTERM`, puis `SIGKILL` **2 secondes plus tard** par un minuteur. Quand on ferme la fenêtre, le processus de l'extension s'arrête avant ces 2 secondes : si tdf ignore `SIGTERM`, il continue tout seul. Les commandes de la banque et de l'examshell (`--banque-corriger`…) ne sont pas arrêtées du tout à la fermeture.

**Correction** : dans `dispose()`, envoyer directement `SIGKILL` au groupe. Garder un ensemble des processus lancés par `Exercices` et les tuer aussi.

### 9. Ctrl+Alt+H et mise à jour du header ne suivent pas la même règle

**Où** : `package.json` (raccourci, `"when": "tdf.projet && …"`) et `src/ui/header.ts`, `surEnregistrement` (cas `"ailleurs"`).

**Le problème** : dans un projet que tdf ne teste pas (minishell, so_long…), le header **est** mis à jour à l'enregistrement si le login correspond, mais **Ctrl+Alt+H ne marche pas**. Un étudiant ne comprendra pas pourquoi.

**À décider** : soit le header est un outil « 42 partout » (alors Ctrl+Alt+H partout dans un `.c`, `.h` ou `Makefile`), soit il ne vit que dans les projets tdf (alors pas de mise à jour « ailleurs »). Vu la règle « rien de 42 hors projet 42 », je propose : **partout où un header 42 existe déjà**, plus Ctrl+Alt+H dans les projets tdf.

### 10. Mise à jour auto de tdf : un échec reste caché pour toujours

**Où** : `src/installateur.ts`, `mettreAJourSiBesoin` (chercher `Mise à jour de tdf impossible`).

**Le problème** : si `git pull --ff-only` échoue (clone abîmé, fichier modifié dans le dossier de tdf), l'erreur va seulement dans le journal. tdf reste vieux sans que personne le sache, jusqu'à ce qu'il passe sous la version minimale.

**Correction** : compter les échecs (dans `globalState`). Au troisième, une notification : « tdf n'arrive plus à se mettre à jour. [Réinstaller] », qui reclone proprement (en gardant `exam/` et `banque_travail/`).

### 11. « Installer tdf ? » n'est proposé qu'une fois, même si on ferme la bulle

**Où** : `src/installateur.ts`, `demander()` (chercher `"Plus tard"`).

**Le problème** : le « déjà proposé » est enregistré **avant** la réponse. Fermer la notification avec la croix, ou la laisser disparaître, vaut « ne plus jamais demander ». Même chose pour la norminette.

**Correction** : n'enregistrer qu'après un vrai clic (« Installer » ou « Plus tard »).

### 12. Le paquet n'est pas prêt pour le Marketplace

**Où** : `package.json` et la façon dont le `.vsix` est construit.

- Le `extension.vsixmanifest` du 1.0.0 a l'air fait à la main : il ne déclare ni README, ni CHANGELOG, ni licence, ni icône. Le Marketplace refuse ou affiche une page vide. **Construire avec `npx @vscode/vsce package`.**
- `"publisher": "tdf-vscode"` est provisoire : il faut l'identifiant du vrai compte éditeur.
- Pas de champ `repository` : vsce avertit et la page n'a pas de lien vers le code.
- `"private": true` ne gêne pas vsce, mais autant l'enlever pour éviter la confusion.

Détail dans [PUBLIER.md](PUBLIER.md).

### 13. Les captures d'écran actuelles montrent des infos perso

Les captures du dossier du projet montrent un **nom et un mail** dans le header, et un chemin `/Users/kamil/...`. Pour le Marketplace, il faut les refaire avec un login neutre (par exemple `fou42 <fou42@student.42.fr>`) et une Libft d'exemple. La capture de l'examen montre aussi la bulle de Git « Git repositories were found in the parent folders » : à fermer avant la capture.

---

## 🟢 Mineur

1. **Réinstaller un tdf abîmé efface le travail d'examen.** `installer()` fait `rmSync(dossierClone)` si le dossier existe sans être complet. S'il contient `exam/` ou `banque_travail/`, ils partent. Garder ces deux dossiers, comme le fait déjà `desinstaller.js`.
2. **Un fichier ouvert puis supprimé peut faire planter « Lancer les tests ».** `enregistrerLeCode` et `chercherProjet` appellent `realpathSync`, qui lève une erreur si le fichier n'existe plus. Utiliser la fonction sûre qui existe déjà (`A()`, celle qui renvoie `undefined`).
3. **Petite fuite d'écouteur.** Dans `courir`, `arret.onCancellationRequested(...)` n'est jamais libéré. Garder le `Disposable` et le libérer dans le `finally`.
4. **`desinstaller.js` construit une expression régulière avec une valeur non échappée.** Ça marche aujourd'hui car les identifiants (`tdf-nuit-des-fous`, `tdf-icones`) n'ont pas de caractère spécial. Échapper quand même (`valeur.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')`).
5. **Deux éditeurs, un seul dossier.** VS Code et Cursor, ou Mac et WSL, partagent `~/.tdf-vscode`. Désinstaller d'un côté retire tdf et les résultats de l'autre. À dire dans le README, ou ne supprimer que si aucune autre installation n'existe (`~/.vscode/extensions`, `~/.cursor/extensions`, `~/.vscode-server/extensions`).
6. **Le journal « Le testeur des fous » apparaît dans la liste Output de tous les projets**, même hors 42. Le créer seulement au premier projet reconnu, pour respecter à 100 % « rien de 42 hors projet 42 ».
7. **Quota des postes 42.** Le home des sessions 42 est petit (souvent quelques Go). tdf + la norminette dans `~/.tdf-vscode` prennent environ 40 Mo. Ça passe, mais à signaler dans le README. Sur un poste 42, la norminette est déjà là : ne pas proposer la sienne si `norminette` est dans le `PATH` (c'est déjà le cas, à vérifier sur un vrai poste).
8. **Code livré minifié sans noms.** Les erreurs du journal donnent des noms comme `ze.tirer` : impossible à relier au code quand un étudiant envoie un rapport. Ajouter `keepNames: true` à esbuild (presque aucun poids en plus).

---

## ✅ Ce qui est solide (à garder)

- **Pas d'injection de commandes** : tout passe par `execFile`/`spawn` avec une liste d'arguments, jamais par un shell. Les noms de fonctions envoyés à tdf sont filtrés par la liste des 43 fonctions.
- **Pages web verrouillées** : CSP sans script en ligne, ressources limitées à `media/`, chaque message des pages vérifié avant usage (réglages, sujet, push_swap). Le texte affiché passe par `textContent` ou est échappé.
- **Bulles Markdown de confiance limitées** à une liste fermée de commandes.
- **Workspace trust** : l'extension refuse de tourner dans un dossier non fiable. `tdf.dossierTesteur` ne peut pas être imposé par un projet (portée `machine`).
- **Écritures sûres** : les résultats sont écrits dans un fichier temporaire puis renommés. Rien n'est jamais écrit dans `~/.testeur_des_fous` ni dans le code de tdf (seulement dans `exam/` et `banque_travail/`, que tdf ignore dans git).
- **Règle « rien hors projet »** respectée : vues masquées, barre d'état cachée, CodeLens et survol qui ne répondent que dans le projet, thème et icônes coupés par défaut.
- **Arrêt propre des tests** par groupe de processus, mode watch qui annule et relance proprement.
