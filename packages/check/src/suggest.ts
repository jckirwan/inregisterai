function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_unused, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const swap = (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1);
      current.push(Math.min(swap, (previous[j] ?? 0) + 1, (current[j - 1] ?? 0) + 1));
    }
    previous = current;
  }
  return previous[b.length] ?? 0;
}

function sharedParts(a: string, b: string): number {
  const partsA = new Set(a.split(/[-._]/));
  const partsB = new Set(b.split(/[-._]/));
  const shared = [...partsA].filter(part => partsB.has(part)).length;
  return shared / (partsA.size + partsB.size - shared);
}

/** True when the wanted name is an existing name with more words added, as "primary-button" is to "button". */
function isVariantOf(wanted: string, existing: string): boolean {
  const parts = new Set(wanted.split(/[-._]/));
  return existing.split(/[-._]/).every(part => parts.has(part));
}

/**
 * How alike two names are, from 0 to 1, is the better of "shares parts of the name" and "is spelled nearly the same". A wanted
 * name that is an existing name with words added is the clearest sign of a reinvented block, so it scores high.
 */
const VARIANT_SCORE = 0.9;

/** A name longer than this is not compared letter by letter: no real name is, and the work grows with both lengths. */
const LONGEST_NAME = 200;

/** The most the spelling of two names can be alike, from their lengths and letters alone: far less work than their distance. */
function mostAlike(wanted: string, letters: ReadonlyMap<string, number>, existing: string): number {
  const longer = Math.max(wanted.length, existing.length, 1);
  const byLength = 1 - Math.abs(wanted.length - existing.length) / longer;
  if (byLength < LEAST_LIKE) return byLength;
  const left = new Map(letters);
  let shared = 0;
  for (let at = 0; at < existing.length; at += 1) {
    const letter = existing[at] as string;
    const held = left.get(letter) ?? 0;
    if (held === 0) continue;
    shared += 1;
    left.set(letter, held - 1);
  }
  // Written as the score itself is, so rounding never puts the most below it.
  return 1 - (longer - shared) / longer;
}

const LEAST_LIKE = 0.4;

/**
 * The existing names closest to a name that does not exist, best first. At most `most`. A name whose letters alone show it
 * cannot be among them is passed over, so the answer is the same as comparing every one in full.
 */
export function closestNames(wanted: string, existing: readonly string[], most = 3): string[] {
  // No real name is this long, and comparing one costs its length for every name there is.
  if (wanted.length > LONGEST_NAME) return [];
  const letters = new Map<string, number>();
  for (let at = 0; at < Math.min(wanted.length, LONGEST_NAME); at += 1) letters.set(wanted[at] as string, (letters.get(wanted[at] as string) ?? 0) + 1);
  const best: { name: string; score: number }[] = [];
  for (const name of existing) {
    let score = Math.max(sharedParts(wanted, name), isVariantOf(wanted, name) ? VARIANT_SCORE : 0);
    const needed = Math.max(LEAST_LIKE, best.length < most ? 0 : (best[most - 1]?.score ?? 0));
    if (wanted.length <= LONGEST_NAME && name.length <= LONGEST_NAME && mostAlike(wanted, letters, name) >= Math.max(needed, score)) score = Math.max(score, 1 - editDistance(wanted, name) / Math.max(wanted.length, name.length, 1));
    if (score < needed) continue;
    best.push({ name, score });
    best.sort((x, y) => y.score - x.score || x.name.localeCompare(y.name));
    if (best.length > most) best.pop();
  }
  return best.map(({ name }) => name);
}
