import { beforeAll, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..', '..', '..');
const BLOCKS = join(import.meta.dir, '..', 'src', 'blocks');
const read = (path: string): string => readFileSync(path, 'utf8');
const STYLES = read(join(import.meta.dir, '..', 'src', 'styles.css'));

/** The text of one `@utility` in the stylesheet, from its name to the next `@utility`. */
function utility(name: string): string {
  // A block writes a utility with `ir:` in front (#135). The stylesheet names it without.
  const start = STYLES.indexOf(`@utility ${name.replace(/^ir:/, '')} {`);
  expect(start).toBeGreaterThan(-1);
  const next = STYLES.indexOf('\n@utility ', start + 1);
  return STYLES.slice(start, next === -1 ? undefined : next);
}

describe('motion is a brand setting', () => {
  const motion = ['ir:ir-motion-overlay', 'ir:ir-motion-backdrop', 'ir:ir-motion-dialog', 'ir:ir-motion-drawer', 'ir:ir-motion-disclosure', 'ir:ir-motion-turn', 'ir:ir-motion-panel', 'ir:ir-motion-reveal'];

  test('each shared motion utility runs only for a person who has not asked for less motion', () => {
    for (const name of motion) expect(utility(name)).toContain('@media (prefers-reduced-motion: no-preference)');
  });

  test('no time or distance is typed in any of them: each reads a setting', () => {
    for (const name of motion) {
      const text = utility(name);
      expect(text).not.toMatch(/\d\s?m?s[;\s,]/);
      expect(text).toMatch(/var\(--motion-/);
    }
  });

  test('the boxes that open leave as well as arrive: starting style and discrete transitions', () => {
    for (const name of ['ir:ir-motion-overlay', 'ir:ir-motion-backdrop', 'ir:ir-motion-dialog', 'ir:ir-motion-drawer']) {
      expect(utility(name)).toContain('@starting-style');
      expect(utility(name)).toContain('transition-behavior: allow-discrete');
    }
    expect(utility('ir-motion-disclosure')).toContain('::details-content');
    expect(utility('ir-motion-disclosure')).toContain('interpolate-size: allow-keywords');
  });

  test('the blocks carry the motion they were planned with', () => {
    const wanted: Readonly<Record<string, readonly string[]>> = {
      [join(BLOCKS, 'floating.ts')]: ['ir:ir-motion-overlay'],
      [join(ROOT, 'registered', 'tooltip', 'web.ts')]: ['ir:ir-motion-overlay'],
      [join(BLOCKS, 'dialog.ts')]: ['ir:ir-motion-backdrop', 'ir:ir-motion-dialog'],
      [join(BLOCKS, 'drawer.ts')]: ['ir:ir-motion-backdrop', 'ir:ir-motion-drawer'],
      [join(BLOCKS, 'disclosure.ts')]: ['ir:ir-motion-disclosure', 'ir:ir-motion-turn'],
      [join(BLOCKS, 'tabs.ts')]: ['ir:ir-motion-panel'],
      [join(BLOCKS, 'region.ts')]: ['ir:ir-motion-reveal'],
    };
    for (const [file, names] of Object.entries(wanted)) for (const name of names) expect(read(file)).toContain(name);
  });

  test('the drawer no longer carries its own timing', () => {
    expect(read(join(BLOCKS, 'drawer.ts'))).not.toMatch(/duration-\d|transition-transform/);
  });

  test('the menu shares the box look, which carries the overlay motion, and the combobox list has it too', () => {
    expect(read(join(BLOCKS, 'floating.ts'))).toMatch(/PANEL_LOOK =\s*'[^']*ir-motion-overlay/);
    expect(read(join(BLOCKS, 'menu.ts'))).toContain("from './floating.ts'");
    // The combobox is a composition (0053): its list is a stack with the options look, which carries the same motion.
    expect(read(join(BLOCKS, 'stack.ts'))).toMatch(/OPTION_ROWS = \[\s*'[^']*ir-motion-overlay/);
  });

  test('the brands set the motion, each in its own character, and the library gives a default for the rest', () => {
    const optional = JSON.parse(read(join(ROOT, 'definition', 'brands', 'optional.json'))) as Record<string, { default: string }>;
    for (const name of ['--motion-quick', '--motion-steady', '--motion-ease', '--motion-rise', '--motion-wait']) {
      expect(optional[name]?.default).toBeDefined();
      for (const brand of ['a', 'b', 'c']) expect(read(join(ROOT, 'definition', 'brands', `${brand}.css`))).toContain(`${name}:`);
    }
  });
});

type Seen = Record<string, Record<string, unknown>>;
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'hold.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
});

describe('a button shows that its action is working', () => {
  test('a slow action shows the spinner only after the wait, and the label stays for a screen reader', () => {
    const slow = seen['slow'] as Record<string, Record<string, unknown>>;
    expect(slow['before']).toMatchObject({ busy: null, ring: false });
    expect(slow['early']).toMatchObject({ busy: null, ring: false });
    expect(slow['shown']).toMatchObject({ busy: 'true', disabled: 'true', ring: true, words: 'Save', hidden: true });
  });

  test('an action that ends at once never shows it', () => {
    expect(seen['instant']).toMatchObject({ busy: null, ring: false, sawRing: false });
  });

  test('a press while it works is ignored', () => {
    const slow = seen['slow'] as Record<string, unknown>;
    expect(slow['pressesWhileWorking']).toBe(1);
  });

  test('it goes back to normal when the action ends, and can be pressed again', () => {
    const slow = seen['slow'] as Record<string, unknown>;
    expect(slow['after']).toMatchObject({ busy: null, disabled: null, ring: false, hidden: false, words: 'Save' });
    expect(slow['pressesAfter']).toBe(2);
  });

  test('it goes back to normal when the action fails', () => {
    const fail = seen['fail'] as Record<string, unknown>;
    expect(fail['shown']).toMatchObject({ busy: 'true', ring: true });
    expect(fail['after']).toMatchObject({ busy: null, disabled: null, ring: false });
  });

  test('a button with no action tied to it never changes', () => {
    expect(seen['plain']).toMatchObject({ busy: null, ring: false });
  });

  test('an icon button does the same, and keeps its name', () => {
    const icon = seen['icon'] as Record<string, Record<string, unknown>>;
    expect(icon['shown']).toMatchObject({ busy: 'true', disabled: 'true', ring: true, name: 'Search', started: 1 });
    expect(icon['after']).toMatchObject({ busy: null, ring: false });
  });

  test('a form shows it on its submit button only, and does not send twice', () => {
    const form = seen['form'] as Record<string, Record<string, unknown> | number>;
    const shown = form['shown'] as Record<string, Record<string, unknown>>;
    expect(shown['send']).toMatchObject({ busy: 'true', ring: true, words: 'Send' });
    expect(shown['other']).toMatchObject({ busy: null, ring: false });
    expect(form['sentWhileWorking']).toBe(1);
    expect((form['after'] as Record<string, Record<string, unknown>>)['send']).toMatchObject({ busy: null, ring: false });
  });

  test('the spinner draws in the shared ring, still for a person who asked for less motion', () => {
    expect(read(join(BLOCKS, 'hold.ts'))).toContain('ir:motion-safe:animate-spin');
    expect(read(join(BLOCKS, 'hold.ts'))).toContain('ir:ir-ring-current');
    expect(utility('ir-ring-current')).toContain('border-radius: 50%');
  });
});
