/**
 * Finds likely copies.
 *
 * The measure, in plain terms:
 * 1. Each component (or a whole file when it holds no components) is turned into a list of its code words.
 *    The text inside quotes is dropped, so renaming a class or rewording a label does not hide a copy.
 * 2. Every run of three words in a row is noted. These runs are called shingles.
 * 3. Two pieces are compared by how much of the smaller one is found in the other:
 *    shared shingles divided by the shingles of the smaller piece.
 *    So a copy that had extra code added to it still counts as a copy.
 * 4. A pair at COPY_THRESHOLD or more is reported as a likely copy.
 * Pieces shorter than MIN_WORDS words are left out, because short pieces look alike by chance.
 *
 * In the sample messy app, true copies score 0.43 to 0.73 and unrelated components score 0.22 or less.
 */

export const SHINGLE_SIZE = 3;
export const COPY_THRESHOLD = 0.35;
export const MIN_WORDS = 60;

/** One piece of code that can be compared with another. */
export interface Unit {
  readonly file: string;
  /** The component's name, or `null` when the unit is a whole file. */
  readonly name: string | null;
  readonly line: number;
  readonly source: string;
}

export interface CopyPair {
  readonly a: { readonly file: string; readonly name: string | null; readonly line: number };
  readonly b: { readonly file: string; readonly name: string | null; readonly line: number };
  /** 0 to 1. */
  readonly alike: number;
}

/** A component starts at `function Name` or at `const Name =` followed by a function. The name starts with a capital. */
const COMPONENT_START =
  /^[ \t]*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Z]\w*)|^[ \t]*(?:export\s+)?const\s+([A-Z]\w*)\s*(?::[^=\n]+)?=\s*(?:\(|async\b|function\b|memo\b|forwardRef\b|React\.|\w+\s*=>)/gm;

/** Splits a file into its components. A file with none is one unit. */
export function unitsOf(file: string, source: string): Unit[] {
  const starts: { name: string; offset: number }[] = [];
  COMPONENT_START.lastIndex = 0;
  for (let match = COMPONENT_START.exec(source); match !== null; match = COMPONENT_START.exec(source)) {
    const name = match[1] ?? match[2];
    if (name !== undefined) starts.push({ name, offset: match.index });
  }
  if (starts.length === 0) return [{ file, name: null, line: 1, source }];
  return starts.map((start, index) => {
    const next = starts[index + 1];
    return {
      file,
      name: start.name,
      line: source.slice(0, start.offset).split('\n').length,
      source: source.slice(start.offset, next === undefined ? source.length : next.offset),
    };
  });
}

function shingles(source: string): Set<string> | null {
  const withoutQuoted = source.replace(/(['"`])(?:\\.|(?!\1)[^\\\n])*\1/g, ' ');
  const words = withoutQuoted.toLowerCase().match(/[a-z_$][\w$]*|\d+/g) ?? [];
  if (words.length < MIN_WORDS) return null;
  const set = new Set<string>();
  for (let i = 0; i + SHINGLE_SIZE <= words.length; i++) set.add(words.slice(i, i + SHINGLE_SIZE).join(' '));
  return set;
}

/** How much of the smaller piece's shingles are also in the other piece, 0 to 1. */
export function alikeness(one: string, other: string): number {
  const a = shingles(one);
  const b = shingles(other);
  if (a === null || b === null) return 0;
  let shared = 0;
  for (const shingle of a) if (b.has(shingle)) shared += 1;
  const smaller = Math.min(a.size, b.size);
  return smaller === 0 ? 0 : shared / smaller;
}

/** Compares every unit with every other and returns the pairs that are likely copies, most alike first. */
export function findCopies(units: readonly Unit[]): CopyPair[] {
  const pairs: CopyPair[] = [];
  for (let i = 0; i < units.length; i++) {
    for (let j = i + 1; j < units.length; j++) {
      const a = units[i];
      const b = units[j];
      if (a === undefined || b === undefined) continue;
      const alike = alikeness(a.source, b.source);
      if (alike >= COPY_THRESHOLD) {
        pairs.push({ a: { file: a.file, name: a.name, line: a.line }, b: { file: b.file, name: b.name, line: b.line }, alike });
      }
    }
  }
  return pairs.sort((x, y) => y.alike - x.alike);
}
