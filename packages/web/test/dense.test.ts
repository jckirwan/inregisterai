import { beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

interface Drawn {
  readonly classes: string;
  readonly inner: string;
  readonly text: string;
}
interface Seen {
  readonly row: Drawn;
  readonly tabs: Drawn;
  readonly columns: Drawn;
  readonly rowRoom: Drawn;
  readonly struck: Drawn & { readonly struckText: string | null; readonly said: string | null };
  readonly plain: Drawn;
  readonly untold: Drawn;
  readonly dashed: Drawn;
  readonly number: Drawn;
  readonly typed: Drawn;
  readonly errors: readonly string[];
}

let seen: Seen;
beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'dense.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Seen;
  if (seen.errors === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

const words = (classes: string): string[] => classes.split(' ');
const sheet = (): string => readFileSync(join(import.meta.dir, '..', '..', '..', 'generated', 'web', 'brands.css'), 'utf8');

describe('a gap for each direction (#355)', () => {
  test('row and columns take gapinline and gapblock, and a row of tabs too', () => {
    expect(words(seen.row.classes)).toEqual(expect.arrayContaining(['ir-gapinline-4-5', 'ir-gapblock-2-5']));
    expect(words(seen.columns.classes)).toEqual(expect.arrayContaining(['ir-gapinline-3-5', 'ir-gapblock-2']));
    expect(seen.tabs.classes).toContain('ir-gapinline-3-5');
  });

  test('a direction beats gap, whatever the order of the rules', () => {
    expect(sheet().includes('.ir-gapinline-4-5.ir-gapinline-4-5{column-gap:var(--space-4-5)!important}')).toBe(true);
    expect(sheet().includes('.ir-gapblock-2-5.ir-gapblock-2-5{row-gap:var(--space-2-5)!important}')).toBe(true);
  });
});

describe('small looks for a dense screen (#355)', () => {
  test('the short width steps are classes of their own', () => {
    expect(sheet().includes('.ir-maxwidth-tiny{max-inline-size:var(--max-width-tiny)!important}')).toBe(true);
    expect(sheet().includes('.ir-maxwidth-short{max-inline-size:var(--max-width-short)!important}')).toBe(true);
  });

  test('a placeholder can be as tall as a row', () => {
    expect(seen.rowRoom.inner).toContain('ir:h-(--placeholder-height)');
  });

  test('struck words are drawn struck and say so', () => {
    expect(seen.struck.struckText).toBe('12');
    expect(seen.struck.said).toBe('No longer: ');
    expect(seen.struck.text).toBe('No longer: 12');
    expect(seen.plain.text).toBe('12');
    expect(seen.plain.inner).not.toContain('line-through');
  });

  test('struck words with nothing to say are not struck', () => {
    expect(seen.untold.text).toBe('12');
    expect(seen.untold.inner).not.toContain('line-through');
  });

  test('a badge takes a dashed edge', () => {
    expect(words(seen.dashed.inner)).toContain('ir:ir-badge-dashed!');
  });

  test('a field takes a face for what is typed', () => {
    for (const field of [seen.number, seen.typed]) {
      expect(words(field.inner)).toContain('ir-face-code');
      expect(words(field.inner)).not.toContain('ir:font-ir-body');
    }
  });
});
