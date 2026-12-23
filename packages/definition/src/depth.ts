/**
 * How deep a definition may nest (IR182). Everything that reads one walks it, and a walk that goes too deep ends the program it
 * runs in: the door, a build, a site. So the depth is counted before anything else walks it. The product's deepest page is 31.
 */
export const MOST_NESTED = 100;
/** The same for a whole definition as a site takes it, with every card written out long, which nests up to twice as deep. */
export const MOST_NESTED_WHOLE = 300;

/** Do lists and groups sit inside each other more than `most` times? It looks no deeper than that, so it is safe on anything. */
export function nestsPast(value: unknown, most: number): boolean {
  if (typeof value !== 'object' || value === null) return false;
  if (most <= 0) return true;
  for (const inner of Object.values(value)) if (nestsPast(inner, most - 1)) return true;
  return false;
}
