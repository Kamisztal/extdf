import * as vscode from 'vscode';
import type { Services } from '../../services.ts';
import type { Exercices } from '../../tdf/exercices.ts';
import type { Testeur } from '../../tdf/installation.ts';
import { Arbre } from '../arbre.ts';
import { Fenetre } from '../fenetre.ts';
import { Banque } from './banque.ts';
import { Examen } from './examen.ts';
import { CORPS, lireAction, type EtatDeLExercice } from './page.ts';

/** Le sujet à droite, le code à gauche : pour l'examen blanc comme pour la banque d'exercices. */
export class Atelier implements vscode.Disposable {
  private readonly fenetre: Fenetre<EtatDeLExercice>;
  private readonly examen: Examen;
  private readonly banque: Banque;
  /** Vide : ses deux liens sont écrits dans package.json (viewsWelcome). */
  private readonly volet = new Arbre('tdf.exam');

  constructor(services: Services) {
    this.fenetre = new Fenetre(services.extension, {
      id: 'tdf.exercice', titre: 'Sujet', dossier: 'exam', corps: CORPS, discret: true, colonne: vscode.ViewColumn.Two,
    }, (recu) => void this.repondre(recu));
    this.examen = new Examen(services, (etat) => (etat ? this.montrer(etat) : this.fenetre.dispose()));
    this.banque = new Banque(services, (etat) => this.montrer(etat));
  }

  /** Vrai quand l'examshell tourne : ce n'est pas le moment de mettre tdf à jour. */
  get examenOuvert(): boolean {
    return this.examen.ouvert;
  }

  passerUnExamen(testeur: Testeur, exercices: Exercices): Promise<void> {
    return this.examen.demarrer(testeur, exercices);
  }

  async sEntrainer(exercices: Exercices): Promise<void> {
    if (this.examen.enCours) {
      void vscode.window.showInformationMessage('Un examen blanc est en cours : termine-le avec « finish » avant de t\'entraîner.');
      return;
    }
    await this.banque.choisir(exercices);
  }

  dispose(): void {
    this.examen.dispose();
    this.volet.dispose();
    this.fenetre.dispose();
  }

  private montrer(etat: EtatDeLExercice): void {
    this.fenetre.ouvrir(etat.nom);
    this.fenetre.afficher(etat);
  }

  private async repondre(recu: unknown): Promise<void> {
    const action = lireAction(recu);
    switch (action) {
      case 'grademe':
      case 'status':
      case 'finish':
        await this.examen.taper(action);
        break;
      case 'corriger':
        await this.banque.corriger();
        break;
      case 'autre':
        await vscode.commands.executeCommand('tdf.entrainement');
        break;
      case undefined:
        break;
    }
  }
}
