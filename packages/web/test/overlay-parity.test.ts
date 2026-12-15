import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

type Seen = Record<string, Record<string, unknown>> & { errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'overlay-parity.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('the overlays a common UI kit has, from atoms and behaviours (#226)', () => {
  test('the tooltip, the toast and their behaviours are registrations, with no coded block', () => {
    for (const name of ['tooltip', 'toast']) expect([SAMPLE.entries[name]?.kind, SAMPLE.entries[name]?.level]).toEqual(['composition', 'molecule']);
    for (const name of ['hover-tip', 'dialog-role', 'live-region', 'timed-dismiss']) expect(SAMPLE.behaviours?.[name]?.kind).toBe('behaviour');
    expect(SAMPLE.leftOut.map(one => one.name)).not.toContain('toast');
  });

  test('the tooltip is a note tied to its trigger, drawn on the brand tip colours', () => {
    expect(seen['tip']).toEqual({ role: 'tooltip', hidden: true, words: 'Deletes the row', surface: true, coded: 0 });
  });

  test('the tooltip shows on focus at once and on hover after the brand wait, stays while pointed at, and Escape puts it away', () => {
    expect(seen['tipShown']).toEqual({ onFocus: true, nativeToggle: true, afterEscape: true, beforeWait: true, afterWait: true, hoverable: true, gone: true });
  });

  test('a popover panel is a dialog named by its button; focus moves into it and comes back on Escape', () => {
    expect(seen['popover']).toEqual({ role: 'dialog', named: true, focusInside: true, focusable: '-1' });
    expect(seen['popoverClosed']).toEqual({ hidden: true, focusBack: true });
  });

  test('a trigger may show only its icon, its words kept as its name', () => {
    expect(seen['iconAlone']).toEqual({ icon: true, wordsHidden: true, arrow: false });
  });

  test('in a menu only what can be pressed is a menu item; a line keeps its own role and words take none', () => {
    expect(seen['menu']?.['roles']).toEqual(['p:none', 'button:menuitem', 'hr:-', 'button:menuitem']);
  });

  test('a dialog may be an alert, described by its words, with first focus in its footer and no close button', () => {
    expect(seen['alert']).toEqual({ role: 'alertdialog', open: true, described: 'This cannot be undone.', first: 'Cancel', closers: 0 });
  });

  test('a dialog may put first focus in its body, and is not described when it has no description', () => {
    expect(seen['profile']).toEqual({ first: 'input', inside: true, closers: 1, described: null });
  });

  test('a drawer has a footer, a description, and may put first focus on the window itself', () => {
    expect(seen['drawer']).toEqual({ footer: true, first: true, described: 'Set your daily goal.' });
  });

  test('the toast region is a polite live region, there before its note, and hidden on paper', () => {
    expect(seen['toastRegion']).toEqual({ live: 'polite', empty: true, print: 'hide' });
  });

  test('a toast goes by itself after the brand time, waits while pointed at, and goes at once from its close button', () => {
    expect(seen['toast']).toEqual({ shown: true, undo: true, timedOut: { gone: true, why: 'time' }, held: true, goneAfterLeave: true, closed: true, why: 'close' });
  });

  test('nothing is said on the console', () => {
    expect(seen.errors).toEqual([]);
  });
});
