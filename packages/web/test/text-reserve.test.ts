import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Drawn { classes: string[]; hidden: string | null; words: string }
interface Seen { reservedEmpty: Drawn; reservedFull: Drawn; plainEmpty: Drawn; changing: { before: Drawn; filled: Drawn; emptied: Drawn } }

let seen: Seen;
beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'text-reserve.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('text with reserve keeps its line when it has nothing to say (#294)', () => {
  test('an empty reserved text keeps one line of its own height, and is hidden from a screen reader', () => {
    expect(seen.reservedEmpty.classes).toContain('ir:min-h-lh');
    expect(seen.reservedEmpty.hidden).toBe('true');
    expect(seen.reservedEmpty.words).toBe('');
  });

  test('with words it is heard as usual, and keeps the same least height', () => {
    expect(seen.reservedFull.hidden).toBeNull();
    expect(seen.reservedFull.words).toBe('Up 4%');
    expect(seen.reservedFull.classes).toContain('ir:min-h-lh');
  });

  test('without reserve an empty text keeps no room', () => {
    expect(seen.plainEmpty.classes).not.toContain('ir:min-h-lh');
    expect(seen.plainEmpty.hidden).toBeNull();
  });

  test('words that come and go are heard only while they are there', () => {
    expect(seen.changing.before.hidden).toBe('true');
    expect(seen.changing.filled).toMatchObject({ hidden: null, words: 'Down 2%' });
    expect(seen.changing.emptied.hidden).toBe('true');
  });
});
