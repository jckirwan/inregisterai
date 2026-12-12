import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  labels: string[];
  buttons: { name: string; icon: string; turned: boolean; hiddenIcon: string }[];
  edges: boolean[];
  before: string[];
  afterButton: string[];
  afterKey: string[];
  afterPlain: string[];
  heard: { from: number; to: number }[];
  spoken: string;
  role: string;
  bareMissing: string;
  bareDrawn: boolean;
}
let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'sortable.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
});

describe('sortable-list: dragging is never the only way', () => {
  test('it is a named list, and each button names its item', () => {
    expect(seen.role).toBe('Steps');
    expect(seen.before).toEqual(['Plan', 'Build', 'Ship']);
    expect(seen.labels).toContain('Move down Plan');
    expect(seen.labels).toContain('Move up Ship');
  });
  test('the up button draws the down icon turned over, and its icon is hidden from a screen reader so only the name is read', () => {
    const [firstUp, firstDown] = seen.buttons;
    expect(firstUp).toEqual({ name: 'Move up Plan', icon: 'down', turned: true, hiddenIcon: 'true' });
    expect(firstDown).toEqual({ name: 'Move down Plan', icon: 'down', turned: false, hiddenIcon: 'true' });
  });
  test('nothing can be moved past the ends', () => {
    // up and down for each of three items, in order: the first up and the last down are out of reach
    expect(seen.edges).toEqual([true, false, false, false, false, true]);
  });
  test('the move down button moves an item, raises reorder and says where it went', () => {
    expect(seen.afterButton).toEqual(['Build', 'Plan', 'Ship']);
    expect(seen.heard[0]).toEqual({ from: 0, to: 1 });
    expect(seen.spoken).toBe('Position 2 of 3');
  });
  test('Alt and the Up key moves an item, and the Up key alone does not', () => {
    expect(seen.afterKey).toEqual(['Build', 'Ship', 'Plan']);
    expect(seen.afterPlain).toEqual(['Build', 'Ship', 'Plan']);
    expect(seen.heard).toHaveLength(2);
  });
  test('without its words nothing is drawn', () => {
    expect(seen.bareMissing).toBe('label');
    expect(seen.bareDrawn).toBe(false);
  });
});
