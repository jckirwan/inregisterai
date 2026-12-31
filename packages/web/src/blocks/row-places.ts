/** Where each mounted row of a long list stands (0213). Apart from `windowed.ts`, so reading a place takes none of it. */

export interface Rows {
  readonly count: number;
  /** The words typing looks for in one row, mounted or not. */
  words(index: number): string;
  /** Mounts one row at once, and gives its first element. */
  reveal(index: number): HTMLElement | undefined;
}

export interface RowPlace {
  readonly rows: Rows;
  readonly index: number;
  /** The room of the rows left out before this one, and after it when it is the last one mounted. */
  readonly before: number;
  readonly after: number;
}

export const places = new WeakMap<Node, RowPlace>();

export const rowAt = (node: Node): RowPlace | undefined => places.get(node);

