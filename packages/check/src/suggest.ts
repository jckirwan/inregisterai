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
 * How alike two names are, from 0 to 1. The better of "shares parts of the name" and "is spelled nearly the same".
 * A wanted name that is an existing name with words added is the clearest sign of a reinvented block, so it scores high.
 */
export function nameLikeness(wanted: string, existing: string): number {
  const spelling = 1 - editDistance(wanted, existing) / Math.max(wanted.length, existing.length, 1);
  return Math.max(spelling, sharedParts(wanted, existing), isVariantOf(wanted, existing) ? VARIANT_SCORE : 0);
}

const VARIANT_SCORE = 0.9;

/** The existing names closest to a name that does not exist, best first. At most three. */
export function closestNames(wanted: string, existing: readonly string[]): string[] {
  return existing
    .map(name => ({ name, score: nameLikeness(wanted, name) }))
    .filter(candidate => candidate.score >= 0.4)
    .sort((x, y) => y.score - x.score || x.name.localeCompare(y.name))
    .slice(0, 3)
    .map(candidate => candidate.name);
}
