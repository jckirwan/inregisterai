/**
 * Ids for the few elements that must point at each other inside one block, such as a field and its label.
 * They are numbered in the order they are made, by kind.
 */
let made = new Map<string, number>();

/** The next id of a kind, such as `ir-text-field-3`. */
export function nextId(kind: string): string {
  const number = (made.get(kind) ?? 0) + 1;
  made.set(kind, number);
  return `${kind}-${number}`;
}

/**
 * Runs a drawing with numbering of its own, and puts the earlier numbering back after, so a drawing started inside another
 * (or between two steps of one) never changes the ids of the other. A server draws each page this way.
 */
export function withIds<T>(job: () => T): T {
  const before = made;
  made = new Map();
  try {
    return job();
  } finally {
    made = before;
  }
}
