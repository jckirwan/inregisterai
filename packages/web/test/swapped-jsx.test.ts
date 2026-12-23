import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Snapshot {
  titles: string[];
  summaries: string[];
  bodies: string[];
  open: boolean[];
  late: string[];
  cards: number;
}
let seen: { left: unknown[]; swapped: string; before: Snapshot; after: Snapshot; errors: string[] };

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'swapped-jsx.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.exitCode).toBe(0);
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
}, 60_000);

describe('components made of parts, swapped and run in React', () => {
  test('every use moved, and nothing threw', () => {
    expect(seen.left).toEqual([]);
    expect(seen.swapped).not.toMatch(/<(Card|Accordion|Panel|Box)/);
    expect(seen.errors).toEqual([]);
  });

  test('the first draw shows each card title and each item', () => {
    expect(seen.before.cards).toBe(2);
    expect(seen.before.titles).toEqual(['Clicked 1', 'Total 1']);
    expect(seen.before.summaries).toEqual(['one', 'Fixed']);
    expect(seen.before.open).toEqual([false, true]);
    expect(seen.before.late).toEqual([]);
  });

  test('a press changes state: words follow, an item and a footer arrive, and what a person opened stays open', () => {
    expect(seen.after.titles).toEqual(['Clicked 2', 'Total 2']);
    expect(seen.after.summaries).toEqual(['one', 'item 1', 'Fixed']);
    expect(seen.after.bodies).toEqual(['body 2', 'body 2', '2']);
    expect(seen.after.open).toEqual([true, false, true]);
    expect(seen.after.late).toEqual(['late']);
  });
});

describe('a flag, swapped and drawn from a server', () => {
  test('a disabled button stays disabled, and an enabled one enabled', () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'swapped-flags.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    expect(run.exitCode).toBe(0);
    const out = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}') as { left: unknown[]; swapped: string; disabled: Record<string, boolean> };
    expect(out.left).toEqual([]);
    expect(out.disabled).toEqual({ bare: true, on: true, off: false, waiting: true, done: false });
  });
});

describe('fields, swapped and run in React', () => {
  interface Fields {
    values: string[];
    ticks: boolean[];
    pressed: string;
    progress: string[];
    state: string;
  }
  let out: { left: { name: string }[]; names: Record<string, unknown>; before: Fields; typed: Fields; reset: Fields; errors: string[] };
  beforeAll(() => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'swapped-fields.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    expect(run.exitCode).toBe(0);
    out = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}') as typeof out;
  }, 60_000);

  test('every field moves but the one named from elsewhere, and nothing throws', () => {
    expect(out.left.map(l => l.name)).toEqual(['Switch']);
    expect(out.errors).toEqual([]);
  });

  test('each keeps its name: a sibling Label, an aria-label or an alt', () => {
    expect(out.names['fields']).toEqual([['Your name', 'name'], ['Search', expect.any(String)]]);
    expect(out.names['area']).toEqual(['Notes', 'notes', 'notes']);
    expect(out.names['ticks']).toEqual(['I agree', 'Alerts']);
    expect(out.names['avatar']).toEqual(['Sam', '/s.png']);
  });

  test('the first draw shows the state the site holds', () => {
    expect(out.before.values).toEqual(['Ada', 'first']);
    expect(out.before.ticks).toEqual([false, true]);
    expect(out.before.progress).toEqual(['10', '100', 'Upload']);
  });

  test('each key, tick and press reaches the state', () => {
    expect(out.typed.state).toBe('Grace|second|true|false|true|q');
    expect(out.typed.pressed).toBe('true');
  });

  test('state set by the site reaches the fields', () => {
    expect(out.reset.values).toEqual(['', 'again']);
    expect(out.reset.ticks).toEqual([false, false]);
    expect(out.reset.progress[0]).toBe('60');
  });
});
