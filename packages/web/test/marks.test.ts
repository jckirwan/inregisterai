import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Saved {
  readonly running: Readonly<Record<string, unknown>>;
  readonly redrawn: string | null;
  readonly after: string | null;
}
interface Shown {
  readonly icon: string;
  readonly tinted: boolean;
  readonly name: string;
}
interface Seen {
  readonly small: { readonly compact: string; readonly tap: string; readonly regular: string; readonly words: string };
  readonly pressed: { readonly before: Shown; readonly after: Shown; readonly washed: boolean; readonly filled: boolean; readonly square: boolean };
  readonly saving: { readonly button: Saved; readonly toggle: Saved };
  readonly skipped: Readonly<Record<string, unknown>>;
  readonly link: { readonly plain: string; readonly tight: string; readonly screens: string };
  readonly badge: Readonly<Record<string, unknown>>;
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

describe('a button waiting on a save its press started (#368)', () => {
  test('a button ignores presses, keeps focus and says it is unavailable, with its spinner', () => {
    expect(seen.saving.button.running).toEqual({ raised: 1, said: 'true', native: false, focused: true, pressed: null, ring: true });
    expect([seen.saving.button.redrawn, seen.saving.button.after]).toEqual(['true', null]);
  });

  test('a toggle button does the same, shows its new state and draws no spinner', () => {
    expect(seen.saving.toggle.running).toEqual({ raised: 1, said: 'true', native: false, focused: true, pressed: 'true', ring: false });
    expect([seen.saving.toggle.redrawn, seen.saving.toggle.after]).toEqual(['true', null]);
  });
});

describe('a card skipped while off screen (#368)', () => {
  test('is skipped only once it has been drawn, with the height it had', () => {
    const none = { marked: false, height: '' };
    expect(seen.skipped).toEqual({ unmeasured: none, empty: none, measured: { marked: true, height: '72px' }, stillWatched: false, watchedAgain: false, gone: none });
  });

  test('on screen only, so print draws every card', async () => {
    const styles = await Bun.file(join(import.meta.dir, '..', 'src', 'styles.css')).text();
    expect(styles).toMatch(/@media screen \{\s*\[data-ir-skip\] \{\s*content-visibility: auto;\s*contain-intrinsic-block-size: auto var\(--ir-skip-height\);/);
  });
});

describe('the lines of a link (#368)', () => {
  test('take a leading step, as text does, also per screen', () => {
    expect(classes(seen.link.tight)).toContain('ir-leading-tight');
    expect(classes(seen.link.screens)).toEqual(expect.arrayContaining(['ir-leading-tight', 'ir:lg:ir-leading-normal']));
  });

  test('stand the brand\'s body leading apart with no step, as text does', () => {
    expect(classes(seen.link.plain)).toContain('ir:leading-(--body-leading,inherit)');
    expect(classes(seen.link.tight)).not.toContain('ir:leading-(--body-leading,inherit)');
  });
});

describe('a badge named apart from its letters (#368)', () => {
  test('shows the letters and is read by its name, with no aria-label on a plain span', () => {
    expect(seen.badge).toEqual({ named: { read: 'Sam starred this', shown: 'S', label: null }, plain: { read: 'S', shown: 'S', label: null }, after: 'S' });
  });
});
