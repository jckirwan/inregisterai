import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(import.meta.dir, '..', 'src');
const ROOT = join(import.meta.dir, '..', '..', '..');

/**
 * A code names one rule. Two lanes once took the same free number for two different rules in two files (issue 268 and
 * issue 294), and nothing failed. A code that is said from more than one file is listed here, as one rule split across
 * the files that find it, so a new clash fails until someone looks.
 */
const SHARED: Record<string, readonly string[]> = {
  // Settings that fight are one rule, on a use of a block and inside one variant (0212).
  IR136: ['together.ts', 'variants.ts'],
  IR147: ['own.ts', 'walk.ts'],
  IR304: ['own.ts', 'walk.ts'],
  IR309: ['own.ts', 'walk.ts'],
  // One bound on helpers: a card is held where it is written, a bind on a page where it is used (0084).
  IR324: ['helpers.ts', 'walk.ts'],
  IR501: ['brands.ts', 'scales.ts'],
  // A side's finding is the brand's own rule, said again with the side's file and words (0130).
  IR505: ['brand-sides.ts', 'brands.ts'],
  // A line height is a plain number: the steps of the leading scale, and the brand's one for small words (0117).
  IR516: ['brands.ts', 'scales.ts'],
  IR623: ['contract.ts', 'owners.ts'],
  IR655: ['contract.ts', 'session.ts'],
};

/** Codes with more than one troubleshooting row, one per way the same rule is met. */
const ROWS_TWICE = ['IR518', 'IR623'];

describe('every check code names one rule', () => {
  test('a code is said from one file only, unless listed as one rule split across files', () => {
    const files = new Map<string, Set<string>>();
    for (const file of readdirSync(SRC).filter(name => name.endsWith('.ts'))) {
      for (const [, code] of readFileSync(join(SRC, file), 'utf8').matchAll(/'(IR\d{3})'/g)) {
        if (code === undefined) continue;
        files.set(code, (files.get(code) ?? new Set()).add(file));
      }
    }
    const clashes = [...files].filter(([code, from]) => from.size > 1 && JSON.stringify([...from].sort()) !== JSON.stringify(SHARED[code])).map(([code, from]) => `${code}: ${[...from].sort().join(', ')}`);
    expect(clashes).toEqual([]);
  });

  test('a code has one troubleshooting row, unless listed', () => {
    const rows = [...readFileSync(join(ROOT, 'docs', 'troubleshooting.md'), 'utf8').matchAll(/^\| (IR\d{3}) \|/gm)].map(match => match[1] ?? '');
    const twice = [...new Set(rows.filter((code, at) => rows.indexOf(code) !== at))].sort();
    expect(twice).toEqual([...ROWS_TWICE]);
  });
});
