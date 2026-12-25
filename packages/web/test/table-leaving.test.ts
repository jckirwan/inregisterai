import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Counts = Readonly<Record<'name' | 'one' | 'two' | 'goneItem' | 'early' | 'late', number>>;
interface Seen {
  readonly shown: Counts;
  readonly changed: Counts;
  readonly signedOut: Counts;
  readonly rows: { readonly same: boolean; readonly sameBlock: boolean; readonly goneConnected: boolean; readonly goneCells: number };
  readonly written: number;
  readonly movedStays: boolean;
  readonly threw: boolean;
  readonly thrown: Counts;
  readonly errors: readonly string[];
}

let seen: Seen;
beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'table-leaving.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Seen;
  if (seen.errors === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

describe('what goes from a table (#362)', () => {
  test('everything is there to start with', () => {
    // The dialog's own copy of the name is the second one in each row.
    expect(seen.shown).toEqual({ name: 6, one: 1, two: 1, goneItem: 1, early: 3, late: 0 });
    expect(seen.errors).toEqual([]);
  });

  test('a row that stays keeps its blocks, and only what now shows is in it: `when`, a part\'s list, a gone row\'s dialog', () => {
    expect(seen.changed).toEqual({ name: 4, one: 1, two: 0, goneItem: 0, early: 1, late: 1 });
    expect([seen.rows.same, seen.rows.sameBlock]).toEqual([true, true]);
  });

  test('a row that goes is taken away whole, not emptied cell by cell', () => {
    expect(seen.rows.goneConnected).toBe(false);
    expect(seen.rows.goneCells).toBe(5);
  });

  test('the table and its block write no class again when only the rows changed, so the browser styles only those (#375)', () => {
    expect(seen.written).toBe(0);
  });

  test('after a sign-out nothing of the visitor\'s is left, in a part or in a dialog', () => {
    expect(seen.signedOut.name).toBe(0);
  });

  test('a block another script moved away is still taken out', () => {
    expect(seen.movedStays).toBe(false);
  });

  test('a table that throws half way leaves nothing that should be gone', () => {
    expect(seen.threw).toBe(true);
    expect([seen.thrown.name, seen.thrown.two]).toEqual([0, 0]);
  });
});
