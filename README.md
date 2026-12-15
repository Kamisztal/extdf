# Le testeur des fous pour VS Code

Ton score Libft, ft_printf, get_next_line ou push_swap dans la barre d'état. L'extension complète [le testeur des fous](https://github.com/SplatchAFK/testeur_des_fous) de Splatch : elle le lance et lit ses résultats, sans jamais le modifier.

## Utilisation

| Dans la barre d'état | Ce que ça veut dire |
|---|---|
| 🃏 Installer tdf | Le testeur manque : un clic le télécharge |
| 🃏 Libft · à tester | Un clic lance les tests |
| ⟳ Libft 12/43 | Tests en cours : un clic permet de les arrêter |
| 🃏 Libft 41/43 | Ton score. Survole-le pour voir les échecs, clique pour relancer |
| 🃏 Libft 41/43 ↺ | Ton code a changé depuis ce test |

Le bouton terminal, à côté, ouvre le vrai menu de tdf. Toutes les commandes sont dans la palette (`Cmd+Maj+P`), sous « tdf ».

Les tests lancés depuis la barre d'état ne rapportent ni XP ni Octets pour Libft et ft_printf : pour faire progresser ton chevalier, passe par le menu de tdf.

Il faut `bash`, `cc`, `make` et `git`, sur macOS ou Linux. Sous Windows, ouvre ton projet dans WSL.

## Limites connues sur macOS (tdf 3.9.0)

- **Libft** : les tests de `ft_split` ne compilent pas avec le compilateur d'Apple, donc le score s'arrête à 42/43. L'infobulle le précise.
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
├── noyau/           reconnaître un projet, comprendre un .res
├── tdf/             installer tdf, le lancer, lire ses résultats
└── ui/              barre d'état et terminal
```

`noyau/` et `tdf/` n'importent jamais `vscode` (ESLint le vérifie) : ils se testent avec `node --test`.

### D'où viennent les résultats

| Module | Lancé depuis la barre d'état | Depuis le menu de tdf |
|---|---|---|
| Libft | `run.sh libft -k`, puis `results` dans le dossier de build | `~/.testeur_des_fous/derniere/libft.res` |
| ft_printf | `run.sh printf --machine FICHIER` | `~/.testeur_des_fous/derniere/printf.res` |
| get_next_line, push_swap | `~/.testeur_des_fous/derniere/<module>.res` | le même fichier |

Sans son interface, tdf n'écrit ni `libft.res` ni `printf.res`. C'est pour cela que l'extension les prend à la source et garde sa propre copie, par projet, dans `~/.tdf-vscode/resultats`. Elle n'écrit jamais dans `~/.testeur_des_fous`.

## Crédits

Le testeur des fous et son fou en pixel art sont de Splatch (`romasant`), sous licence MIT. Projet étudiant non officiel, sans lien avec l'Association 42.
