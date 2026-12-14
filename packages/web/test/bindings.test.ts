import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { statePaths } from '../src/render/bindings.ts';

describe('what reads shared state', () => {
  test('a bind, a helper argument and a word blank are all found', () => {
    expect(statePaths({ $bind: 'state.a.b' })).toEqual(['a.b']);
    expect(statePaths({ $bind: 'item.key', via: 'equals', args: { to: { $bind: 'state.picker.chosen' } } })).toEqual(['picker.chosen']);
    expect(statePaths({ $word: 'count', values: { n: { $bind: 'state.cart.size' } } })).toEqual(['cart.size']);
    expect(statePaths({ $bind: 'content.title' })).toEqual([]);
  });
});

describe('a drawn page and shared state, in a real DOM', () => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  test('a change updates only what reads it: nothing else is drawn again, and typing and focus are kept', () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'bindings.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    const lines = run.stdout.toString().trim().split('\n');
    const seen = JSON.parse(lines[lines.length - 1] ?? '{}') as {
      before: { shown: string[]; checked: boolean[] };
      after: { shown: string[]; checked: boolean[] };
      state: unknown;
      replaced: number;
      sameField: boolean;
      typed: string;
      focusKept: boolean;
    };
    expect(run.stderr.toString()).not.toContain('error');
    expect(seen.before).toEqual({ shown: ['Apple'], checked: [true, false] });
    expect(seen.after).toEqual({ shown: ['Banana'], checked: [false, true] });
    expect(seen.state).toEqual({ picker: { chosen: 'b' } });
    expect(seen.replaced).toBe(0);
    expect(seen.sameField).toBe(true);
    expect(seen.typed).toBe('typed by a person');
    expect(seen.focusKept).toBe(true);
  });

  test('a disclosure a person opened stays open, and the same element, when its part changes or the whole page is drawn again', () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'disclosure.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    const lines = run.stdout.toString().trim().split('\n');
    const seen = JSON.parse(lines[lines.length - 1] ?? '{}') as { start: boolean[]; afterRegion: boolean[]; regionKept: boolean; afterPage: boolean[]; pageKept: boolean };
    expect(seen.start).toEqual([false, false]);
    // Nothing was drawn again: the part that reads state kept its element, and both are still open.
    expect(seen.regionKept).toBe(true);
    expect(seen.afterRegion).toEqual([true, true]);
    expect(seen.pageKept).toBe(true);
    expect(seen.afterPage).toEqual([true, true]);
  });
});
