import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = Record<string, Record<string, unknown>> & { redraw: boolean; errors: string[] };

const run = (...args: string[]): Seen => {
  const done = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'sidebar-composed.dom.ts'), ...args], { stdout: 'pipe', stderr: 'pipe' });
  if (done.exitCode !== 0) throw new Error(done.stderr.toString());
  const lines = done.stdout.toString().trim().split('\n');
  return JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
};

let wide: Seen;
let narrow: Seen;

beforeAll(() => {
  wide = run();
  narrow = run('--narrow');
}, 60_000);

describe('the sidebar, a composition of atoms, disclose and sidebar-group (0057)', () => {
  test('groups the links under their headings, as lists named by them, with the current page marked', () => {
    expect(wide.shape).toEqual({
      navLabel: 'Section',
      groups: 3,
      headings: ['Start', 'More'],
      listItems: [2, 1, 1],
      // Links with no heading are a plain list, named by nothing.
      listNames: ['Start', 'More', null],
      current: [null, 'page', null, null],
      controls: true,
      toggleLabel: 'Menu',
      look: { box: 'rail', region: 'side' },
      print: 'hide',
      // The button is compact until the page gives its own tap step.
      tap: { open: 'compact', closed: 'roomy' },
      expanded: 'true',
      hidden: false,
      line: true,
    });
  });

  test('starts open on a wide screen and folded on a narrow one, then follows the person', () => {
    expect([wide.shape?.['expanded'], wide.shape?.['hidden']]).toEqual(['true', false]);
    expect([narrow.shape?.['expanded'], narrow.shape?.['hidden']]).toEqual(['false', true]);
    expect(narrow.folded).toEqual({ expanded: 'true', hidden: false, line: true });
  });

  test('the toggle folds it to a rail, and opens it again', () => {
    expect(wide.folded).toEqual({ expanded: 'false', hidden: true, line: true });
    expect(wide.opened).toEqual({ expanded: 'true', hidden: false, line: true });
  });

  test('collapsed starts it folded, on any screen', () => {
    expect(wide.startsFolded).toEqual({ hidden: true, expanded: 'false' });
    expect(narrow.startsFolded).toEqual({ hidden: true, expanded: 'false' });
  });

  test('Escape in the open navigation folds it and puts focus back on the button', () => {
    expect(wide.escape).toEqual({ expanded: 'false', hidden: true, line: true, focusBack: true });
    expect(narrow.escape).toEqual({ expanded: 'false', hidden: true, line: true, focusBack: true });
  });

  test('a redraw keeps every element', () => {
    expect(wide.redraw).toBe(true);
  });

  test('a server draws it open with its ARIA true, as on a wide screen, before any script runs', () => {
    expect(wide.server).toEqual({ expanded: 'true', hidden: false, named: [true, true, false, true] });
  });

  test('says nothing on the console', () => {
    expect(wide.errors).toEqual([]);
    expect(narrow.errors).toEqual([]);
  });
});
