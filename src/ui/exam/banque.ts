import { dirname } from 'node:path';
import * as vscode from 'vscode';
import { lireSujet, SOURCES, type Exercice, type Source } from '../../noyau/exam.ts';
import { signaler, type Services } from '../../services.ts';
import type { Exercices } from '../../tdf/exercices.ts';
import { enregistrerDans, ouvrirLesFichiers } from './fichiers.ts';
import type { EtatDeLExercice } from './page.ts';

const CLE_REUSSIS = 'exercicesReussis';

interface Choix extends vscode.QuickPickItem {
  exercice?: Exercice;
}

/** La banque d'exercices de tdf, sans l'interface : on choisit, on écrit, tdf corrige. */
export class Banque {
  private readonly services: Services;
  private readonly montrer: (etat: EtatDeLExercice) => void;
  private exercices: Exercices | undefined;
  private ouvert: { exercice: Exercice; fichiers: string[] } | undefined;
  private occupee = false;

  constructor(services: Services, montrer: (etat: EtatDeLExercice) => void) {
    this.services = services;
    this.montrer = montrer;
  }

  async choisir(exercices: Exercices): Promise<void> {
    this.exercices = exercices;
    const choix = await vscode.window.showQuickPick(this.lister(exercices), {
      title: 'Banque d\'exercices de tdf',
      placeHolder: 'Un nom, une notion ou un niveau',
      matchOnDescription: true,
    }).then((item) => item, (erreur) => {
      signaler(this.services.journal, 'La banque d\'exercices ne s\'ouvre pas', erreur);
      return undefined;
    });
    if (choix?.exercice) {
      await this.ouvrir(exercices, choix.exercice);
    }
  }

  async corriger(): Promise<void> {
    const { ouvert, exercices } = this;
    if (!ouvert || !exercices || this.occupee) {
      return;
    }
    const { exercice, fichiers } = ouvert;
    this.occupee = true;
    this.afficher(exercice, 'en cours');
    try {
      await enregistrerDans(dirname(fichiers[0] ?? ''));
      const correction = await exercices.corriger(exercice);
      if (correction.verdict === 'reussi' || correction.verdict === 'memoire non verifiee') {
        await this.retenir(exercice);
      }
      this.services.journal.info(`${exercice.nom} : ${correction.verdict}`);
      this.afficher(exercice, correction);
    } catch (erreur) {
      this.afficher(exercice);
      signaler(this.services.journal, 'La correction n\'a pas pu aller au bout', erreur);
    } finally {
      this.occupee = false;
    }
  }

  private async ouvrir(exercices: Exercices, exercice: Exercice): Promise<void> {
    try {
      const fichiers = await exercices.ouvrir(exercice);
      this.ouvert = { exercice, fichiers };
      this.afficher(exercice);
      await ouvrirLesFichiers(fichiers);
    } catch (erreur) {
      signaler(this.services.journal, `${exercice.nom} ne s'ouvre pas`, erreur);
    }
  }

  private afficher(exercice: Exercice, correction?: EtatDeLExercice['correction']): void {
    const { source, nom, niveau, notion } = exercice;
    this.montrer({
      nom,
      contexte: [SOURCES[source], `niveau ${niveau}`, notion].filter(Boolean).join(' · '),
      sujet: lireSujet(this.exercices!.sujet(source, nom, this.services.maison.langue)),
      correction,
    });
  }

  private async lister(exercices: Exercices): Promise<Choix[]> {
    const reussis = new Set(this.reussis);
    // Sur Mac, tdf ne peut corriger ni les entraînements Libft ni ceux de printf : inutile de les proposer.
    const sources = (Object.keys(SOURCES) as Source[]).filter((source) => process.platform !== 'darwin' || source === 'exam' || source === 'noel');
    const liste = (await exercices.lister())
      .filter(({ source }) => sources.includes(source))
      .map((exercice) => ({ ...exercice, fait: exercice.fait || reussis.has(cle(exercice)) }));
    const aFaire = liste.filter(({ source, fait }) => source === 'exam' && !fait);
    const hasard = aFaire[Math.floor(Math.random() * aFaire.length)];
    return [
      ...(hasard ? [{ label: '$(sync) Au hasard', description: 'un exercice d\'exam pas encore réussi', exercice: hasard }] : []),
      ...sources.flatMap((source): Choix[] => {
        const groupe = liste.filter((exercice) => exercice.source === source).sort((a, b) => a.niveau - b.niveau);
        const faits = groupe.filter(({ fait }) => fait).length;
        return groupe.length === 0 ? [] : [
          { label: `${SOURCES[source]} ${faits}/${groupe.length}`, kind: vscode.QuickPickItemKind.Separator },
          ...groupe.map((exercice) => ({
            label: `${exercice.fait ? '$(pass-filled)' : '$(circle-outline)'} ${exercice.nom}`,
            description: `niveau ${exercice.niveau} · ${exercice.notion}`,
            exercice,
          })),
        ];
      }),
    ];
  }

  /** Les exercices réussis depuis VS Code. tdf note les siens ; on garde ceux qu'il refuse à tort sur Mac. */
  private get reussis(): string[] {
    return this.services.memoire.get<string[]>(CLE_REUSSIS, []);
  }

  private async retenir(exercice: Exercice): Promise<void> {
    await this.services.memoire.update(CLE_REUSSIS, [...new Set([...this.reussis, cle(exercice)])]);
  }
}

function cle({ source, nom }: Exercice): string {
  return `${source}/${nom}`;
}
