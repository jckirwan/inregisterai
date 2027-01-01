/** Grouping by several fields, column groups and the place of the first unread (0218). Worked cases are on the cards. */
import { describe, expect, test } from 'bun:test';
import { runHelper } from '../src/helpers.ts';
import { withWork } from '../src/work.ts';

const run = (name: string, value: unknown, args: Record<string, unknown>) => runHelper(name, value, args, 'en') as Record<string, unknown>[];
const rows = Array.from({ length: 10_000 }, (_, index) => ({ key: String(index), region: `r${index % 4}`, shop: `s${index % 50}`, month: `m${index % 12}`, sales: 1 }));

describe('helpers that group rows (0218)', () => {
  test('ten thousand rows in three levels, with a total on each, stay within the work a site helper has', () => {
    const out = withWork(1_000_000, () => run('grouped-levels', rows, { by: ['region', 'shop', 'month'], total: 'sales' }));
    expect(out.filter(row => row['level'] === 1).reduce((sum, row) => sum + (row['sales'] as number), 0)).toBe(10_000);
    expect(out.filter(row => row['level'] === 4)).toHaveLength(10_000);
  });

  test('a total takes no name the rows say of themselves, and names of every object are fields like any other', () => {
    const [row] = run('grouped-levels', [{ constructor: 'a', level: 9, __x: 1 }], { by: 'constructor', total: ['level', 'toString'], leaves: false });
    expect(row).toEqual({ key: '/a', level: 1, label: 'a', count: 1, toString: 0 });
  });

  test('two long names that are cut to the same key still get a key each', () => {
    const long = 'x'.repeat(80);
    const keys = run('grouped-levels', [{ name: `${long}1` }, { name: `${long}2` }], { by: 'name', leaves: false }).map(row => row['key']);
    expect(new Set(keys).size).toBe(2);
  });
});
