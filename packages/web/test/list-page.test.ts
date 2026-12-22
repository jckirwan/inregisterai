import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = Record<string, any> & { errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'list-page.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('a whole list page written only in the definition (0074)', () => {
  test('it starts with every record, twenty columns, no filter set and nothing said on the console', () => {
    expect(seen['start']).toEqual({ rows: 40, counts: ['40', '40'], set: '0', columns: 20, unreadable: 0 });
    expect(seen.errors).toEqual([]);
  });

  test('a typed bound filters as it is typed, keeps focus in its field, and counts what shows and how many filters are set', () => {
    const after = seen['afterBound'];
    expect([after.rows, after.counts, after.set, after.sameField, after.focused, after.value]).toEqual([20, ['20', '40'], '1', true, true, '1k']);
    expect(after.least).toBeGreaterThanOrEqual(1_000);
  });

  test('words that do not read set no bound, and the page says so', () => {
    expect(seen['unreadable']).toEqual({ rows: 40, messages: 1, focused: true });
  });

  test('every filter applies: chosen names, ticked names, a yes or no, words in any case, and what was marked', () => {
    expect(seen['genre']).toEqual({ rows: 7, genres: ['Poetry'] });
    expect(seen['format']).toEqual({ choices: 4, formats: ['Audio'], sameBoxes: true });
    expect([seen['signed'], seen['signedOff']]).toEqual([14, 40]);
    expect(seen['words']).toEqual({ rows: 8, all: true });
    expect([seen['marked'].rows, seen['shown']]).toEqual([38, 40]);
  });

  test('it sorts by the field chosen, either way, with a missing value last', () => {
    expect([seen['ascending'].ordered, seen['ascending'].last]).toEqual([true, 'Not known']);
    expect([seen['descending'].ordered, seen['descending'].last]).toEqual([true, 'Not known']);
  });

  test('a filter change touches only the rows it adds or takes away: no row that stays is made again or written to', () => {
    expect(seen['bounded']).toEqual({ added: 0, removed: 20, inside: 0 });
    expect(seen['rewritten']).toEqual({ added: 0, removed: 0, inside: 0 });
    expect([seen['marked'].added, seen['marked'].removed, seen['marked'].inside]).toEqual([0, 2, 0]);
  });

  test('a page that hands a composition a whole slice draws nothing again when another field of it changes, and keeps focus', () => {
    expect(seen['slice']).toEqual({ added: 0, removed: 0, inside: 0, focused: true, sameField: true });
  });

  test('a table whose cells come from each follows a row that changes, and touches only that row', () => {
    expect(seen['oneRecord'].shows).toBe(true);
    expect([seen['oneRecord'].added, seen['oneRecord'].removed]).toEqual([0, 0]);
    expect(seen['oneRecord'].inside).toBeGreaterThan(0);
  });
});
