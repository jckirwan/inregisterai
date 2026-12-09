/**
 * Ids for the few elements that must point at each other inside one block, such as a field and its label.
 * They are numbered in the order they are made, by kind.
 */
const made = new Map<string, number>();

/** The next id of a kind, such as `ir-text-field-3`. */
export function nextId(kind: string): string {
  const number = (made.get(kind) ?? 0) + 1;
  made.set(kind, number);
  return `${kind}-${number}`;
}

/**
 * Starts the numbering again. A server calls this before each page it draws, so the same page always gives the same
 * HTML. In a browser the numbering simply runs on.
 */
export function resetIds(): void {
  made.clear();
}
