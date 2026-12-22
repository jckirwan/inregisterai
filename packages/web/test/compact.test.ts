import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Named {
  readonly name: string | null;
  readonly text: string | null;
}
interface Carded {
  readonly role: string | null;
  readonly name: string | null;
}
interface Seen {
  readonly plain: Named;
  readonly counted: Named;
  readonly none: Named;
  readonly cleared: Named;
  readonly menu: Named;
  readonly popover: Named;
  readonly group: Carded;
  readonly article: Carded;
  readonly status: Carded;
  /** Whether a normal card, then a bare one, has a frame or a surface. */
  readonly frames: readonly boolean[];
  readonly toggle: string;
  readonly compact: string;
  readonly list: { readonly start: string; readonly picked: string; readonly same: string; readonly followed: string; readonly back: string; readonly chosen: readonly string[] };
  readonly errors: readonly string[];
}

let seen: Seen;
beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'compact.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Seen;
  if (seen.errors === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

describe('a count on a button (#356)', () => {
  test('is seen beside the words, and heard after them', () => {
    expect(seen.counted).toEqual({ name: 'Columns, 2 hidden', text: 'Columns 2' });
  });

  test('nothing is drawn or renamed with no count, or a count of nothing', () => {
    expect(seen.plain).toEqual({ name: null, text: 'Columns' });
    expect(seen.none).toEqual({ name: null, text: 'Columns' });
    expect(seen.cleared).toEqual({ name: null, text: 'Columns' });
  });

  test('a menu and a popover hand it to their button', () => {
    expect(seen.menu.name).toBe('View, 3 hidden');
    expect(seen.popover.name).toBe('Filters, 4 applied');
  });
});

describe('a card that is an article or a status (#356)', () => {
  test('takes that role and its own name, and is a group otherwise', () => {
    expect(seen.group).toEqual({ role: 'group', name: 'Box' });
    expect(seen.article).toEqual({ role: 'article', name: 'A record' });
    expect(seen.status).toEqual({ role: 'status', name: 'Loading records' });
  });

  test('a bare card has no frame and no surface', () => {
    expect(seen.frames).toEqual([true, false]);
  });
});

describe('a compact toggle button (#356)', () => {
  test('reads the brand\'s compact room, and any other keeps its own', () => {
    expect(seen.compact.split(' ')).toEqual(expect.arrayContaining(['ir:px-(--toggle-padding-inline-compact)', 'ir:py-(--toggle-padding-block-compact)']));
    expect(seen.toggle.split(' ')).toEqual(expect.arrayContaining(['ir:px-ir-4', 'ir:py-ir-2']));
  });
});

describe('a listbox follows the page (#356)', () => {
  test('a pick holds until the page gives a new value, which then shows', () => {
    expect(seen.list).toEqual({ start: 'Apple', picked: 'Banana', same: 'Banana', followed: 'Cherry', back: 'Apple', chosen: ['apple'] });
  });
});
