import { expect, test } from 'bun:test';
import { treeRows } from '../src/blocks/schedule-time.ts';
import { runHelper } from '../src/helpers.ts';

/** Data says how deep a tree goes and how alike names are, so neither may stop the page. */
test('a chain of resources as long as the list is walked, in the order given', () => {
  const chain = Array.from({ length: 30_000 }, (_, at) => ({ id: `${at}`, name: `${at}`, ...(at === 0 ? {} : { parent: `${at - 1}` }) }));
  expect(treeRows(chain, new Map()).at(-1)).toMatchObject({ id: '29999', depth: 29_999 });
  const two = [{ id: 'a' }, { id: 'b', parent: 'a' }, { id: 'c', parent: 'b' }, { id: 'd', parent: 'a' }, { id: 'e' }];
  expect(treeRows(two, new Map()).map(row => row.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
});

test('names cut to the same pivot key each get a number of their own, quickly', () => {
  const records = Array.from({ length: 4000 }, (_, at) => ({ name: `${'x'.repeat(250)}${at}`, sales: 1 }));
  const from = performance.now();
  const rows = runHelper('pivot', records, { by: ['name'], values: [{ field: 'sales' }] }) as { key: string }[];
  expect(new Set(rows.map(row => row.key)).size).toBe(4000);
  expect(performance.now() - from).toBeLessThan(2000);
});
