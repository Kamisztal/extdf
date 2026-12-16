/**
 * Les deux piles de push_swap et leurs onze opérations. Le sommet est au rang 0.
 * Sans page ni VS Code : ce fichier sert à la page et à ses tests.
 */

const INVERSES = {
  sa: 'sa', sb: 'sb', ss: 'ss', pa: 'pb', pb: 'pa', ra: 'rra', rb: 'rrb', rr: 'rrr', rra: 'ra', rrb: 'rb', rrr: 'rr',
};

function echanger(pile) {
  if (pile.length > 1) {
    [pile[0], pile[1]] = [pile[1], pile[0]];
  }
}

function pousser(depart, arrivee) {
  if (depart.length > 0) {
    arrivee.unshift(depart.shift());
  }
}

function monter(pile) {
  if (pile.length > 1) {
    pile.push(pile.shift());
  }
}

function descendre(pile) {
  if (pile.length > 1) {
    pile.unshift(pile.pop());
  }
}

export class Piles {
  constructor(nombres, operations) {
    this.depart = [...nombres];
    this.operations = operations;
    this.revenirAuDebut();
  }

  revenirAuDebut() {
    this.a = [...this.depart];
    this.b = [];
    /** Nombre d'opérations déjà jouées. */
    this.rang = 0;
    /** Les « pa » et « pb » sur une pile vide ne font rien : il faut le savoir pour revenir en arrière. */
    this.vides = new Set();
  }

  get fini() {
    return this.rang >= this.operations.length;
  }

  /** Trié comme le demande le sujet : tout dans A, du plus petit au plus grand, B vide. */
  get trie() {
    return this.b.length === 0 && this.a.every((nombre, i) => i === 0 || this.a[i - 1] < nombre);
  }

  avancer() {
    if (!this.fini) {
      const operation = this.operations[this.rang];
      if ((operation === 'pa' && this.b.length === 0) || (operation === 'pb' && this.a.length === 0)) {
        this.vides.add(this.rang);
      }
      this.appliquer(operation);
      this.rang++;
    }
  }

  reculer() {
    if (this.rang > 0) {
      this.rang--;
      if (!this.vides.delete(this.rang)) {
        this.appliquer(INVERSES[this.operations[this.rang]]);
      }
    }
  }

  allerA(rang) {
    const but = Math.max(0, Math.min(this.operations.length, rang));
    if (but < this.rang / 2) {
      this.revenirAuDebut();
    }
    while (this.rang < but) {
      this.avancer();
    }
    while (this.rang > but) {
      this.reculer();
    }
  }

  appliquer(operation) {
    const { a, b } = this;
    switch (operation) {
      case 'sa': echanger(a); break;
      case 'sb': echanger(b); break;
      case 'ss': echanger(a); echanger(b); break;
      case 'pa': pousser(b, a); break;
      case 'pb': pousser(a, b); break;
      case 'ra': monter(a); break;
      case 'rb': monter(b); break;
      case 'rr': monter(a); monter(b); break;
      case 'rra': descendre(a); break;
      case 'rrb': descendre(b); break;
      case 'rrr': descendre(a); descendre(b); break;
    }
  }
}
