import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lireBilan } from '../src/noyau/bilan.ts';
import { echapper, presenter, type Etat } from '../src/ui/presentation.ts';
import { fixture } from './outils.ts';

const BASE: Etat = { projet: { module: 'libft', chemin: '/p' }, testeurInstalle: true, installation: false, perime: false };
const avecScore = (contenu: string, plus: Partial<Etat> = {}): Etat => ({ ...BASE, score: { bilan: lireBilan('libft', contenu), date: new Date(0), retestees: new Map(), reussies: new Set<string>() }, ...plus });

test('affiche les échecs dans l\'infobulle, en rouge seulement pour une fonction qui marchait', () => {
  const etat = avecScore(fixture('libft.res'));
  assert.equal(presenter(etat).couleur, 'aucune');
  const vue = presenter({ ...etat, score: { ...etat.score!, reussies: new Set(['ft_atoi']) } });
  assert.equal(vue.texte, '🃏 Libft 40/43');
  assert.equal(vue.couleur, 'echec');
  assert.equal(vue.commande, 'tdf.lancerTests');
  assert.match(vue.infobulle, /\*\*UB\*\* ft\\_atoi/);
  assert.match(vue.infobulle, /ft\\_split · le fichier de tests de tdf ne compile pas/);
});

test('tout réussi : vert, ou sans couleur si le code a changé', () => {
  const contenu = 'T\tatoi\tok\t1\t0\nEND\n';
  assert.equal(presenter(avecScore(contenu)).couleur, 'reussi');
  assert.match(presenter(avecScore(contenu)).infobulle, /Tout est propre/);
  const perime = presenter(avecScore(contenu, { perime: true }));
  assert.equal(perime.couleur, 'aucune');
  assert.match(perime.infobulle, /ton code a changé depuis/);
});

test('push_swap : rouge seulement si un test qui passait ne passe plus', () => {
  const score = { bilan: lireBilan('push_swap', fixture('push_swap.res')), date: new Date(0), retestees: new Map<string, Date>(), reussies: new Set<string>() };
  const etat: Etat = { ...BASE, projet: { module: 'push_swap', chemin: '/p' }, score };
  assert.ok(score.bilan.ok < score.bilan.total);
  assert.equal(presenter(etat).couleur, 'aucune');
  assert.equal(presenter({ ...etat, score: { ...score, evolution: { casses: ['x'], repares: [] } } }).couleur, 'echec');
});

test('les autres états proposent la bonne action', () => {
  assert.equal(presenter(BASE).texte, '🃏 Libft · à tester');
  assert.equal(presenter({ ...BASE, testeurInstalle: false }).commande, 'tdf.installer');
  const enCours = presenter({ ...BASE, enCours: { faits: 12 } });
  assert.equal(enCours.texte, '$(sync~spin) Libft 12/43');
  assert.equal(enCours.commande, 'tdf.arreterTests');
  assert.equal(presenter({ ...BASE, enCours: { faits: 0, fonctions: ['ft_atoi'] } }).texte, '$(sync~spin) ft_atoi');
  assert.equal(presenter({ ...BASE, enCours: { faits: 1, fonctions: ['ft_atoi', 'ft_itoa'] } }).texte, '$(sync~spin) Libft 1/2');
});

test('quelques fonctions testées ne donnent pas un score vert', () => {
  const vue = presenter(avecScore('T\tatoi\tok\t1\t0\nT\titoa\tskip\t0\t0\tnon sélectionnée\nEND\n'));
  assert.equal(vue.couleur, 'aucune');
  assert.match(vue.infobulle, /Seules quelques fonctions/);
});

test('le texte de tdf ne peut pas injecter de Markdown', () => {
  assert.equal(echapper('[x](command:y) <b> *a*\n# b'), '\\[x\\]\\(command:y\\) \\<b\\> \\*a\\* \\# b');
});
