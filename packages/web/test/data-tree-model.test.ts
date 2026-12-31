import { describe, expect, test } from 'bun:test';
import { asData, byValue, columnsOf, move, parse, rowsOfData, shown, tickStates, toggleTick } from '../src/blocks/data-tree-model.ts';

const items = [
  { value: 'a', label: 'Docs', items: [{ value: 'a1', label: 'One', items: [{ value: 'a11', label: 'Deep' }] }, { value: 'a2', label: 'Two', disabled: true, reason: 'Locked' }] },
  { value: 'b', label: 'Notes' },
];

describe('the rows of a data tree', () => {
  test('nest to any depth', () => {
    const rows = shown(parse(items), new Set(['a', 'a1']));
    expect(rows.map(one => `${one.level} ${one.node.value} ${one.place}/${one.size}`)).toEqual(['1 a 1/2', '2 a1 1/2', '3 a11 1/1', '2 a2 2/2', '1 b 2/2']);
  });

  test('a branch with every row that can be ticked named is ticked', () => {
    const roots = parse(items);
    const states = tickStates(roots, new Set(['a11']));
    expect([states.get(byValue(roots).get('a1')!), states.get(roots[0]!)]).toEqual(['true', 'true']);
  });

  test('ticking a branch passes over a disabled row', () => {
    const roots = parse(items);
    expect(toggleTick(roots, new Set(), roots[0]!).sort()).toEqual(['a', 'a1', 'a11']);
  });

  test('a row moves to another parent and never into itself', () => {
    const roots = parse(items);
    const all = byValue(roots);
    expect(move(roots, all.get('a')!, all.get('a1'), 0)).toBe(false);
    expect(move(roots, all.get('a11')!, undefined, 2)).toBe(true);
    expect(asData(roots).map(one => one['value'])).toEqual(['a', 'b', 'a11']);
  });

  test('looking a word up keeps the way to it', () => {
    expect(shown(parse(items), new Set(), 'deep').map(one => one.node.value)).toEqual(['a', 'a1', 'a11']);
  });

  test('columns follow the way to the open row', () => {
    const roots = parse(items);
    expect(columnsOf(roots, byValue(roots).get('a1')).map(column => column.map(one => one.node.value))).toEqual([['a', 'b'], ['a1', 'a2'], ['a11']]);
  });

  test('rows outside first and last cannot be used, nor a branch with none left', () => {
    const roots = parse(
      [{ label: '08', items: [{ label: '00', at: '08:00' }] }, { label: '09', items: [{ label: '00', at: '09:00' }, { label: '30', at: '09:30' }] }],
      { first: '09:30', last: '', outside: 'Closed then' },
    );
    expect([roots[0]!.off, roots[1]!.off, roots[1]!.children.map(one => one.off)]).toEqual([true, false, [true, false]]);
  });

  test('a JSON value becomes rows, with text in quotes', () => {
    expect(rowsOfData({ name: 'x', size: 2 })).toEqual([
      { value: '/name', label: 'name:', detail: '"x"', tone: 'success' },
      { value: '/size', label: 'size:', detail: '2', tone: 'action' },
    ]);
  });
});
