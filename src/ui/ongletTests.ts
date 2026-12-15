import * as vscode from 'vscode';
import type { Bilan, Test } from '../noyau/bilan.ts';
import { PARTIES_LIBFT } from '../noyau/libft.ts';
import { NOMS } from '../noyau/projet.ts';
import { adresse } from './chemins.ts';
import type { Vue } from './vue.ts';
import { messages, PAS_TESTABLE } from './vueTest.ts';

export interface Demande {
  /** Libft : les fonctions cochées. undefined : tout le projet. */
  fonctions?: string[];
  requete: vscode.TestRunRequest;
  arret: vscode.CancellationToken;
}

type Lancer = (demande: Demande) => Promise<void>;

/** Le panneau Tests de VS Code, rempli avec les tests de tdf. */
export class OngletTests implements vscode.Disposable {
  private readonly controleur = vscode.tests.createTestController('tdf', 'Le testeur des fous');
  private readonly profil: vscode.TestRunProfile;
  /** Les tests affichés, par nom (Libft) ou par « section/nom ». */
  private feuilles = new Map<string, vscode.TestItem>();
  private vue: Vue | undefined;
  private execution: vscode.TestRun | undefined;
  /** Heure du lancement en cours : son résultat n'est pas encore dans le score. */
  private debut: Date | undefined;
  private annonces = new Set<string>();
  private publie = '';

  constructor(lancer: Lancer) {
    this.profil = this.controleur.createRunProfile(
      'Lancer les tests',
      vscode.TestRunProfileKind.Run,
      (requete, arret) => lancer({ fonctions: this.fonctions(requete), requete, arret }),
      true,
    );
  }

  /** Met l'arbre à jour, et publie un résultat arrivé autrement que par `commencer`. */
  afficher(vue: Vue | undefined): void {
    this.vue = vue;
    if (!vue) {
      this.controleur.items.replace([]);
      this.feuilles.clear();
      this.publie = '';
      return;
    }
    this.construire(vue);
    if (this.execution) {
      return;
    }
    if (vue.bilan && this.publie !== this.cle(vue)) {
      // Dernier argument : ne pas prendre le focus. `false` : VS Code n'a pas à garder ce résultat, le dépôt le fait.
      const requete = new vscode.TestRunRequest(undefined, undefined, this.profil, false, true);
      const execution = this.controleur.createTestRun(requete, 'Dernier résultat', false);
      this.annonces.clear();
      this.annoncer(execution, vue.bilan);
      execution.end();
      this.publie = this.cle(vue);
    }
    const modifies = [...this.feuilles].filter(([nom]) => vue.estModifie(nom)).map(([, item]) => item);
    if (modifies.length > 0) {
      this.controleur.invalidateTestResults(modifies);
    }
  }

  /** Début d'un lancement, d'où qu'il vienne : onglet, barre d'état ou bouton dans le code. */
  commencer(fonctions: string[] | undefined, requete?: vscode.TestRunRequest): void {
    const choisies = fonctions?.flatMap((nom) => this.feuilles.get(nom) ?? []);
    this.execution = this.controleur.createTestRun(
      requete ?? new vscode.TestRunRequest(choisies, undefined, this.profil, false, true),
      'tdf',
    );
    this.debut = new Date();
    this.annonces.clear();
    for (const item of choisies ?? this.feuilles.values()) {
      this.execution.started(item);
    }
  }

  /** Résultat partiel de la Libft : chaque fonction passe au vert ou au rouge dès que tdf l'a testée. */
  avancer(bilan: Bilan): void {
    if (this.execution) {
      this.annoncer(this.execution, bilan);
    }
  }

  /** À appeler après `afficher`, une fois le résultat rangé. Sans bilan : les tests ont été arrêtés. */
  terminer(bilan: Bilan | undefined, fonctions: string[] | undefined): void {
    if (this.execution && bilan) {
      const tests = fonctions ? bilan.tests.filter(({ nom }) => fonctions.includes(nom)) : bilan.tests;
      this.annoncer(this.execution, { ...bilan, tests });
      this.publie = this.vue ? this.cle(this.vue) : '';
    }
    this.execution?.end();
    this.execution = undefined;
    this.debut = undefined;
  }

  /** Ouvre sous la ligne le détail de l'échec, avec l'attendu et l'obtenu côte à côte. */
  async montrerEchec(nom: string): Promise<void> {
    const item = this.feuilles.get(nom);
    if (!item) {
      return;
    }
    const chemin: string[] = [];
    for (let actuel: vscode.TestItem | undefined = item; actuel; actuel = actuel.parent) {
      chemin.unshift(actuel.id);
    }
    try {
      // Commande du bouton de VS Code dans la marge. Elle veut l'identifiant complet, séparé par des \0.
      await vscode.commands.executeCommand('vscode.peekTestError', [this.controleur.id, ...chemin].join('\0'));
    } catch {
      // Elle n'est pas documentée : si elle disparaît, l'onglet Tests montre la même chose.
      await vscode.commands.executeCommand('vscode.revealTestInExplorer', item);
    }
  }

  dispose(): void {
    this.execution?.end();
    this.controleur.dispose();
  }

  private cle({ projet, score }: Vue): string {
    const dates = score ? [score.date, ...score.retestees.values()].map((date) => date.getTime()) : [];
    return [projet.chemin, ...dates].join('|');
  }

  private fonctions({ include, exclude }: vscode.TestRunRequest): string[] | undefined {
    if (this.vue?.projet.module !== 'libft' || (!include && !exclude?.length)) {
      return undefined;
    }
    const noms = (items: readonly vscode.TestItem[]): string[] =>
      items.flatMap((item) => (item.children.size > 0 ? noms([...item.children].map(([, enfant]) => enfant)) : [item.id]));
    const exclus = new Set(noms(exclude ?? []));
    const choisis = (include ? noms(include) : [...this.feuilles.keys()]).filter((nom) => !exclus.has(nom));
    return choisis.length === this.feuilles.size ? undefined : choisis;
  }

  private construire(vue: Vue): void {
    this.feuilles = new Map();
    const { projet } = vue;
    const id = `${projet.module}:${projet.chemin}`;
    const racine = this.controleur.items.get(id)
      ?? this.controleur.createTestItem(id, NOMS[projet.module], adresse(projet.chemin));
    const groupes = projet.module === 'libft'
      ? PARTIES_LIBFT.map(({ titre, fonctions }) => ({ titre, items: fonctions.map((nom) => this.fonction(racine, titre, nom, vue)) }))
      : this.sections(racine, vue.bilan?.tests ?? []);

    racine.children.replace(
      groupes.flatMap(({ titre, items }, rang) => {
        if (!titre) {
          return items;
        }
        const groupe = racine.children.get(titre) ?? this.controleur.createTestItem(titre, titre);
        groupe.sortText = ordre(rang);
        groupe.children.replace(items);
        return [groupe];
      }),
    );
    racine.description = vue.bilan?.incomplet ? 'tests impossibles sur cette machine' : undefined;
    if (this.controleur.items.size !== 1 || !this.controleur.items.get(id)) {
      this.controleur.items.replace([racine]);
    }
  }

  private fonction(racine: vscode.TestItem, titre: string, nom: string, vue: Vue): vscode.TestItem {
    const definition = vue.definitions.get(nom);
    const uri = definition && adresse(definition.chemin);
    const connu = racine.children.get(titre)?.children.get(nom);
    // L'adresse d'un TestItem ne se change pas : il en faut un neuf quand le fichier apparaît ou bouge.
    const item = connu?.uri?.toString() === uri?.toString() && connu ? connu : this.controleur.createTestItem(nom, nom, uri);
    const test = vue.test(nom);

    item.range = definition && new vscode.Range(definition.ligne, 0, definition.ligne, 0);
    item.sortText = ordre(this.feuilles.size);
    item.description = definition ? (test?.fauteDuTesteur ? 'pas testable ici' : undefined) : 'pas écrite';
    this.feuilles.set(nom, item);
    return item;
  }

  /** gnl et push_swap rangent leurs tests par section ; printf n'en a pas. */
  private sections(racine: vscode.TestItem, tests: Test[]): { titre: string; items: vscode.TestItem[] }[] {
    const sections = new Map<string, vscode.TestItem[]>();
    for (const [rang, test] of tests.entries()) {
      const parent = test.section ? racine.children.get(test.section) : racine;
      const id = identifiant(test);
      const item = parent?.children.get(id) ?? this.controleur.createTestItem(id, test.nom);
      item.sortText = ordre(rang);
      this.feuilles.set(id, item);
      const items = sections.get(test.section) ?? [];
      // Deux tests de même nom n'en font qu'un : VS Code exige des identifiants uniques.
      sections.set(test.section, items.includes(item) ? items : [...items, item]);
    }
    return [...sections].map(([titre, items]) => ({ titre, items }));
  }

  private annoncer(execution: vscode.TestRun, bilan: Bilan): void {
    for (const test of bilan.tests) {
      const id = bilan.module === 'libft' ? test.nom : identifiant(test);
      const item = this.feuilles.get(id);
      if (!item || test.etat === 'non teste' || this.annonces.has(id)) {
        continue;
      }
      this.annonces.add(id);
      if (test.etat === 'reussi') {
        execution.passed(item);
      } else if (test.etat === 'absent' || test.fauteDuTesteur) {
        // Ni vert ni rouge : ce code n'a pas été testé.
        execution.skipped(item);
        if (test.fauteDuTesteur) {
          execution.appendOutput(`${test.nom} : ${PAS_TESTABLE}\r\n`, undefined, item);
        }
      } else {
        execution.failed(item, this.messages(item, test));
      }
    }
  }

  private messages(item: vscode.TestItem, test: Test): vscode.TestMessage[] {
    const endroit = this.vue?.endroit(test, this.debut);
    const lieu = endroit
      ? new vscode.Location(adresse(endroit.chemin), new vscode.Position(endroit.ligne, 0))
      : item.uri && item.range && new vscode.Location(item.uri, item.range);

    return messages(test).map(({ texte, comparatif }) => {
      const message = comparatif
        ? vscode.TestMessage.diff(texte, comparatif.attendu, comparatif.obtenu)
        : new vscode.TestMessage(texte);
      message.location = lieu;
      return message;
    });
  }
}

function identifiant(test: Test): string {
  return `${test.section}/${test.nom}`;
}

/** VS Code trie par ordre alphabétique : on impose l'ordre de tdf. */
function ordre(rang: number): string {
  return String(rang).padStart(4, '0');
}
