import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  readonly shown: readonly string[];
  readonly sameRow: boolean;
  readonly sameBlock: boolean;
  readonly goneRow: { readonly connected: boolean; readonly blocks: number };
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
  test('a block swapped by `when` leaves only the new one in its cell, and the row that stays keeps its blocks', () => {
    expect(seen.shown).toEqual(['1:a 1:late', '1:c 1:early']);
    expect(seen.sameRow).toBe(true);
    expect(seen.sameBlock).toBe(true);
    expect(seen.errors).toEqual([]);
  });

  test('a row that goes is taken away whole, not emptied cell by cell', () => {
    expect(seen.goneRow).toEqual({ connected: false, blocks: 2 });
  });
});
