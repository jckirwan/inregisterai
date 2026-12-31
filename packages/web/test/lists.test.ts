import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, any> = {};

beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'lists.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as typeof seen;
  if (seen['errors'] === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

test('nothing is said on the console', () => {
  expect(seen['errors']).toEqual([]);
});

describe('a list that stands on the page, with several choices', () => {
  test('says it takes several, is named, marks what is chosen, and Tab goes to a chosen one', () => {
    expect(seen['standing'].first).toEqual({ multi: 'true', name: 'Fruit', state: ['Apple false', 'Banana true tick', 'Cherry false', 'Damson false'], stops: ['Banana'] });
  });

  test('ticks another and says every chosen value', () => {
    expect(seen['standing'].picked.said).toEqual(['picks ["Banana","Apple"]']);
  });

  test('moves a page at a time and stops at the ends', () => {
    expect([seen['standing'].paged, seen['standing'].back]).toEqual(['ir-option:Damson', 'ir-option:Apple']);
  });

  test('keeps a disabled option from being chosen and shows its reason', () => {
    expect(seen['standing'].off).toMatchObject({ disabled: 'true', reason: 'Sold out', selected: 'false' });
  });

  test('gives the stop back to a chosen option as focus leaves', () => {
    expect(seen['standing'].after).toEqual(['Apple']);
  });
});

describe('a list behind a button', () => {
  test('with multiple stays open, and the button shows every chosen word', () => {
    expect(seen['select'].many).toEqual({ said: ['picks ["Apple"]', 'picks ["Apple","Damson"]'], words: 'Apple, Damson', open: 'true' });
  });

  test('with tabtakes, Tab chooses the option it leaves', () => {
    expect(seen['select'].tab).toEqual({ said: ['change "Banana"'], words: 'Banana' });
  });
});

describe('a field you type in', () => {
  test('with openonfocus opens as it takes focus, and a title is not counted as a choice', () => {
    expect([seen['combobox'].closed, seen['combobox'].opened]).toEqual(['false', { open: 'true', options: 4, heading: 'none' }]);
  });

  test('takes several, stays open, and does not take a disabled one', () => {
    expect(seen['combobox'].onDisabled).toEqual(['picks ["Apple"]']);
    expect(seen['combobox'].taken).toEqual({ multi: 'true', state: ['Apple true tick', 'Cherry true tick', 'Banana false', 'Damson false'], open: 'true', value: '', active: ['Cherry'] });
  });

  test('with tabtakes, Tab takes the active choice, and the list opens again at it', () => {
    expect(seen['combobox'].tabbed).toEqual({ stayed: 'false', value: 'Banana', open: 'false' });
    expect(seen['combobox'].reopened).toBe('Banana');
  });
});

describe('a tree that keeps what is chosen', () => {
  test('ticks a leaf and says its branch is mixed, and ticks all of a ticked branch', () => {
    expect(seen['tree'].first).toEqual(['docs 1 false - 0', 'guide 2 false - -1', 'notes 2 false - -1', 'row 1 false - -1']);
    expect(seen['tree'].mixed.rows.slice(0, 2)).toEqual(['docs 1 mixed - -1', 'guide 2 true - 0']);
    expect(seen['tree'].all.rows.slice(0, 3)).toEqual(['docs 1 true - 0', 'guide 2 true - -1', 'notes 2 true - -1']);
  });

  test('makes a row with other controls one item, named by its button, and only its controls take Tab', () => {
    expect(seen['tree'].rowNow).toEqual({ role: 'treeitem', name: 'readme', controls: [-1, 0, 0], items: 4 });
  });

  test('selects several with a press and Space', () => {
    expect(seen['tree'].several).toEqual({ multi: 'true', guide: 'true', notes: 'true', said: ['picks ["guide"]', 'picks ["guide","notes"]'] });
  });

  test('selects one, starting at the one the page gives', () => {
    expect(seen['tree'].one).toEqual({ given: { selected: ['notes'], stop: 0, multi: null }, then: ['guide'], said: ['picks ["guide"]'] });
  });
});
