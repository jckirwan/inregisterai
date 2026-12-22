import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Shown {
  readonly icon: string;
  readonly tinted: boolean;
  readonly name: string;
}
interface Seen {
  readonly small: { readonly compact: string; readonly tap: string; readonly regular: string; readonly words: string };
  readonly pressed: { readonly before: Shown; readonly after: Shown; readonly washed: boolean; readonly filled: boolean; readonly square: boolean };
  readonly errors: readonly string[];
}

let seen: Seen;
beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'marks.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Seen;
  if (seen.errors === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

const classes = (text: string): readonly string[] => text.split(' ');

describe('a small toggle button with an icon alone (#368)', () => {
  test('at the compact density is square at the compact height, with no room round the icon', () => {
    expect(classes(seen.small.compact)).toEqual(expect.arrayContaining(['ir:p-0', 'ir:min-w-(--control-height-compact)']));
    expect(classes(seen.small.compact)).not.toContain('ir:px-(--toggle-padding-inline-compact)');
  });

  test('with a tap step is square at that size', () => {
    expect(classes(seen.small.tap)).toEqual(expect.arrayContaining(['ir:p-0', 'ir:min-w-ir-tap']));
  });

  test('keeps its room with neither, and a button of words keeps its own', () => {
    expect(classes(seen.small.regular)).toEqual(expect.arrayContaining(['ir:px-ir-4', 'ir:py-ir-2']));
    expect(classes(seen.small.words)).toContain('ir:px-(--toggle-padding-inline-compact)');
  });
});

describe('a pressed toggle button marked by its filled symbol (#368)', () => {
  test('draws the filled symbol in place of the outlined one, with no tick', () => {
    expect([seen.pressed.before.icon, seen.pressed.after.icon]).toEqual(['star', 'star-filled']);
    expect([seen.pressed.before.name, seen.pressed.after.name]).toEqual(['Star', 'Star']);
  });

  test('takes the pick colour only where the wash takes the fill away', () => {
    expect([seen.pressed.before.tinted, seen.pressed.after.tinted, seen.pressed.washed, seen.pressed.filled]).toEqual([false, true, false, false]);
  });

  test('its own symbol counts for an icon alone', () => {
    expect(seen.pressed.square).toBe(true);
  });
});
