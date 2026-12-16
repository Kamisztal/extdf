import * as vscode from 'vscode';
import { melanger, palier } from '../../noyau/piles.ts';
import type { Projet } from '../../noyau/projet.ts';
import { message, type Services } from '../../services.ts';
import { PushSwap } from '../../tdf/pushSwap.ts';
import { Fenetre } from '../fenetre.ts';
import { CORPS, lireDemande, type Demande, type EtatDesPiles } from './page.ts';

/** push_swap coup par coup : les vrais coups du programme de l'étudiant, rejoués sous ses yeux. */
export class Visualiseur implements vscode.Disposable {
  private readonly services: Services;
  private readonly preparer: (projet: Projet) => Promise<void>;
  private readonly pushSwap = new PushSwap();
  private readonly fenetre: Fenetre<EtatDesPiles>;
  private projet: Projet | undefined;
  private enCours = false;

  /** `preparer` est attendu avant chaque lancement : c'est là que le code ouvert est enregistré. */
  constructor(services: Services, preparer: (projet: Projet) => Promise<void>) {
    this.services = services;
    this.preparer = preparer;
    this.fenetre = new Fenetre(services.extension, {
      id: 'tdf.piles', titre: 'push_swap pas à pas', dossier: 'piles', corps: CORPS, colonne: vscode.ViewColumn.Beside,
    }, (recu) => {
      const demande = lireDemande(recu);
      if (demande) {
        void this.lancer(demande);
      }
    }, () => this.pushSwap.dispose());
  }

  async ouvrir(projet: Projet): Promise<void> {
    const deja = this.fenetre.ouverte && this.projet?.chemin === projet.chemin;
    this.projet = projet;
    this.fenetre.ouvrir();
    if (!deja) {
      await this.lancer({ type: 'melanger', taille: 100, strategie: '' });
    }
  }

  dispose(): void {
    this.fenetre.dispose();
    this.pushSwap.dispose();
  }

  private async lancer(demande: Demande): Promise<void> {
    const projet = this.projet;
    if (!projet || this.enCours) {
      return;
    }
    const { strategie } = demande;
    const nombres = demande.type === 'melanger' ? melanger(demande.taille) : demande.nombres;
    this.enCours = true;
    this.fenetre.afficher({ enCours: true, nombres, coups: [], strategie });
    try {
      await this.preparer(projet);
      const { coups, probleme } = await this.pushSwap.lancer(projet, nombres, strategie);
      this.fenetre.afficher({ enCours: false, nombres, coups, strategie, probleme, palier: palier(nombres.length, coups.length) });
    } catch (erreur) {
      this.services.journal.warn(`push_swap pas à pas : ${message(erreur)}`);
      this.fenetre.afficher({ enCours: false, nombres, coups: [], strategie, probleme: `Impossible : ${message(erreur)}` });
    } finally {
      this.enCours = false;
    }
  }
}
