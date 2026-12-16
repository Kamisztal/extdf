export class Piles {
  constructor(nombres: readonly number[], operations: readonly string[]);
  readonly a: number[];
  readonly b: number[];
  readonly rang: number;
  readonly fini: boolean;
  readonly trie: boolean;
  avancer(): void;
  reculer(): void;
  allerA(rang: number): void;
}
