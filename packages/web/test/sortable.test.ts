import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  labels: string[];
  buttons: { name: string; icon: string; turned: boolean; hiddenIcon: string }[];
  edges: boolean[];
  before: string[];
  roles: string[];
  firstReads: string[];
  afterButton: string[];
  markupAfterButton: string[];
  tabAfterButton: string[];
  readingOrder: string[];
  focusKept: boolean;
  afterKey: string[];
  afterPlain: string[];
  orderHeard: number[][];
  afterRedraw: string[];
  markupAfterRedraw: string[];
  afterAdd: string[];
  afterRemove: string[];
  buttonsLeft: number;
  wrapped: boolean;
  heard: { from: number; to: number }[];
  spoken: string;
  name: string;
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

describe('sortable-list: the children stay where the page put them', () => {
  test('the block is the list, and each child is a list item where it stands, with nothing wrapped round it', () => {
    expect(seen.role).toBe('list');
    expect(seen.name).toBe('Steps');
    expect(seen.roles).toEqual(['listitem', 'listitem', 'listitem']);
    expect(seen.wrapped).toBe(false);
  });
  test('moving an item changes the shown order and not the page markup', () => {
    expect(seen.before).toEqual(['Plan', 'Build', 'Ship']);
    expect(seen.afterButton).toEqual(['Build', 'Plan', 'Ship']);
    expect(seen.markupAfterButton).toEqual(['Plan', 'Build', 'Ship']);
  });
});

describe('sortable-list: dragging is never the only way', () => {
  test('each button names its item, and the up button draws the down icon turned over, hidden from a screen reader', () => {
    expect(seen.labels).toContain('Move down Plan');
    expect(seen.labels).toContain('Move up Ship');
    const [firstUp, firstDown] = seen.buttons;
    expect(firstUp).toEqual({ name: 'Move up Plan', icon: 'down', turned: true, hiddenIcon: 'true' });
    expect(firstDown).toEqual({ name: 'Move down Plan', icon: 'down', turned: false, hiddenIcon: 'true' });
  });
  test('nothing can be moved past the ends', () => {
    // up and down for each of three items, in order: the first up and the last down are out of reach
    expect(seen.edges).toEqual([true, false, false, false, false, true]);
  });
  test('the move down button moves an item, raises reorder with the new order and says where it went', () => {
    expect(seen.heard[0]).toMatchObject({ from: 0, to: 1 });
    expect(seen.orderHeard[0]).toEqual([1, 0, 2]);
    expect(seen.spoken).toBe('Position 2 of 3');
  });
  test('Alt and the Up key moves an item, and the Up key alone does not', () => {
    expect(seen.afterKey).toEqual(['Build', 'Ship', 'Plan']);
    expect(seen.afterPlain).toEqual(['Build', 'Ship', 'Plan']);
    expect(seen.heard).toHaveLength(2);
    expect(seen.orderHeard[1]).toEqual([1, 2, 0]);
  });
});

describe('sortable-list: Tab, reading and focus follow the shown order', () => {
  test('the buttons stand in the document in the shown order, so Tab reaches them that way', () => {
    expect(seen.firstReads).toEqual(['Move down Plan', 'Move up Build', 'Move down Build', 'Move up Ship']);
    expect(seen.tabAfterButton).toEqual(['Move down Build', 'Move up Plan', 'Move down Plan', 'Move up Ship']);
  });
  test('a screen reader is given the items in the shown order', () => {
    expect(seen.readingOrder).toEqual(['Build', 'Plan', 'Ship']);
  });
  test('focus stays on the button that was used', () => {
    expect(seen.focusKept).toBe(true);
  });
});

describe('sortable-list: a page that owns the children', () => {
  test('when the page draws its children in a new order, the block follows it', () => {
    expect(seen.afterRedraw).toEqual(['Build', 'Ship', 'Plan']);
    expect(seen.markupAfterRedraw).toEqual(['Build', 'Ship', 'Plan']);
  });
  test('a child added later takes the end, and a child taken away leaves with its buttons', () => {
    expect(seen.afterAdd).toEqual(['Build', 'Ship', 'Plan', 'Learn']);
    expect(seen.afterRemove).toEqual(['Ship', 'Plan', 'Learn']);
    expect(seen.buttonsLeft).toBe(3);
  });
  test('without its words nothing is drawn', () => {
    expect(seen.bareMissing).toBe('label');
    expect(seen.bareDrawn).toBe(false);
  });
});
