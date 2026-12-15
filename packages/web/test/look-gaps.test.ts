import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  hidden: string[];
  shown: string[];
  unseenLabel: string[];
  overhang: string[];
  notOverhang: string[];
  floatingRest: string[];
  above: string[];
  trackRow: string[];
  toggleWords: string[];
  toggleButton: string[];
}
let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'look-gaps.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('looks that close a gap with a library', () => {
  test('unseen words are read aloud and not drawn', () => {
    expect(seen.hidden).toContain('ir:sr-only');
    expect(seen.shown).not.toContain('ir:sr-only');
    expect(seen.unseenLabel).toContain('ir:sr-only');
  });

  test('a layer with overhang puts a corner block on the corner, out of the size of the layer', () => {
    expect(seen.overhang).toContain('ir:absolute');
    expect(seen.overhang).toContain('ir:translate-x-1/2');
    expect(seen.notOverhang).not.toContain('ir:absolute');
  });

  test('a label inside a text field floats, and a label above does not', () => {
    expect(seen.floatingRest).toContain('ir:absolute');
    expect(seen.floatingRest.join(' ')).toContain('ir:top-[calc(var(--field-height)/2)]');
    expect(seen.above).not.toContain('ir:absolute');
  });

  test('the track look and an icon-only toggle', () => {
    expect(seen.trackRow).toContain('ir:bg-ir-highlight');
    expect(seen.toggleWords).toContain('ir:sr-only');
    expect(seen.toggleButton.join(' ')).toContain('ir-wash-clear');
    expect(seen.toggleButton.join(' ')).toContain('ir-outline-none');
  });
});
