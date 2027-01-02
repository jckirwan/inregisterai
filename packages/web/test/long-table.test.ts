import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Table {
  readonly box: string;
  readonly table: string;
  readonly heads: readonly string[];
  readonly rows: readonly string[];
  readonly cells: readonly string[];
}
type Seen = Readonly<Record<'plain' | 'sticky' | 'tinted' | 'unknown' | 'hover' | 'sides' | 'both' | 'fine' | 'padded', Table>> & { readonly errors: readonly string[] };

let seen: Seen;
beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'long-table.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Seen;
  if (seen.errors === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

const words = (classes: string | undefined): string[] => (classes ?? '').split(' ').filter(one => one !== '');

describe('a table with nothing set (#354)', () => {
  test('keeps its box, its rows and its room', () => {
    expect(words(seen.plain.box)).toContain('ir:overflow-x-auto');
    expect(seen.plain.table).toBe('ir:w-full ir:border-collapse');
    expect(seen.plain.rows).toEqual(['', '', '']);
    expect(words(seen.plain.cells[0])).toEqual(expect.arrayContaining(['ir:px-(--table-cell-padding-inline)', 'ir:py-(--table-cell-padding-block)']));
  });
});

describe('heads that stay in view (#354)', () => {
  test('each head sticks, on its own surface, under the bar layer', () => {
    for (const head of seen.sticky.heads) expect(words(head)).toEqual(expect.arrayContaining(['ir:sticky', 'ir:top-(--ir-table-top)', 'ir:ir-layer-sticky', 'ir:bg-ir-surface']));
    expect(words(seen.sticky.table)).toEqual(expect.arrayContaining(['ir:border-separate', 'ir:border-spacing-0']));
    expect(words(seen.sticky.box)).toContain('ir:isolate');
  });
});

describe('tinted rows (#354)', () => {
  test('a row takes the tone named for it, as a word or as the tone of its record', () => {
    expect(seen.tinted.rows[0]).toContain('--color-warning');
    expect(seen.tinted.rows[1]).toContain('--color-action');
    expect(seen.tinted.rows[2]).toBe('');
  });

  test('a tone nobody has draws nothing and is said', () => {
    expect(seen.unknown.rows[0]).toBe('');
    expect(seen.errors.join(' ')).toContain('purple');
  });

  test('hover is opt-in, and a tinted row keeps its tint', () => {
    expect(seen.hover.rows[0]).not.toContain('hover');
    expect(seen.hover.rows[1]).toContain('ir:ir-row-hover');
  });
});

describe('cell room by side (#354)', () => {
  test('a side step sets the sides and leaves the rest', () => {
    expect(words(seen.sides.cells[0])).toEqual(expect.arrayContaining(['ir-paddinginline-1', 'ir:py-(--table-cell-padding-block)']));
    expect(words(seen.both.cells[0])).toEqual(expect.arrayContaining(['ir-paddinginline-4', 'ir-paddingblock-1']));
    expect(words(seen.both.heads[0])).toEqual(expect.arrayContaining(['ir-paddinginline-4', 'ir-paddingblock-1']));
    expect(words(seen.padded.cells[0])).toContain('ir-padding-4');
  });

  test('a close room is the side steps, with the half step above and below', () => {
    expect(words(seen.fine.cells[0])).toEqual(expect.arrayContaining(['ir-paddinginline-1', 'ir-paddingblock-1-5']));
  });
});
