import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  tap: string | null;
  classes: string[];
  density: string | null;
  size: string | null;
  readsTap: boolean;
  page: string[];
}
let seen: Record<string, Seen[]> & { tagButton?: { roomy: string[]; plain: string[] } };

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'own-taps.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
});

/** Unset, then roomy, then compact, then taken off again. */
const steps = (name: string): (string | null)[] => (seen[name] ?? []).map(one => one.tap);
const classes = (name: string): string[][] => (seen[name] ?? []).map(one => one.classes);

describe('a control a block draws itself takes its own tap step (#163)', () => {
  // The popover is a composition: its button's tap is the composition's own (popover.test.ts).
  for (const name of ['dialog', 'drawer']) {
    test(`${name}: the setting reaches its own button as tap, follows a change, and goes when taken off`, () => {
      expect(steps(name)).toEqual([null, 'roomy', 'compact', null]);
      expect(classes(name)).toEqual([[], ['ir-tap-roomy'], ['ir-tap-compact'], []]);
      expect((seen[name] ?? []).every(one => one.readsTap)).toBe(true);
    });

    test(`${name}: the page's own buttons inside, and the block itself, are left alone`, () => {
      expect((seen[name] ?? []).every(one => one.page.length === 0)).toBe(true);
    });
  }

  for (const name of ['navbar', 'sidebar', 'sortable']) {
    test(`${name}: its button is compact until the setting is given, then reads the tap size at that step`, () => {
      expect(steps(name)).toEqual([null, 'roomy', 'compact', null]);
      expect(classes(name)).toEqual([[], ['ir-tap-roomy'], ['ir-tap-compact'], []]);
      expect((seen[name] ?? []).map(one => one.readsTap)).toEqual([false, true, true, false]);
      // Compact and a tap step fight on one control, so only one is ever on it.
      for (const one of seen[name] ?? []) expect(one.tap !== null && (one.density !== null || one.size !== null)).toBe(false);
      expect((seen[name] ?? []).every(one => one.page.length === 0)).toBe(true);
    });
  }

  test('a lightbox and a tag take tap on the block, which reaches every control they draw', () => {
    expect(classes('lightbox')).toEqual([[], ['ir-tap-roomy'], ['ir-tap-compact'], []]);
    expect(classes('tag')).toEqual([[], ['ir-tap-roomy'], ['ir-tap-compact'], []]);
  });

  test("a tag's remove button reads the tap size only with a step, and keeps the 24px floor without one", () => {
    expect(seen.tagButton?.roomy).toContain('ir:min-h-ir-tap');
    expect(seen.tagButton?.roomy).not.toContain('ir:size-6');
    expect(seen.tagButton?.plain).toContain('ir:size-6');
  });
});
