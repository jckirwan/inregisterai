import { describe, expect, test } from 'bun:test';
import { applySets, isListEdit, stateAt, writesOf, writtenPaths } from '../src/contract/store.ts';

/** The three list edits of an action's `sets` (0187). */
const bind = (path: string) => ({ $bind: path });
const put = { 'notes.list': { $put: { key: bind('args.key'), message: bind('args.message'), stay: bind('args.stay') } } };
const change = { 'notes.list': { $change: { key: bind('args.key'), message: bind('args.message'), stay: bind('args.stay') } } };
const drop = { 'notes.list': { $drop: bind('args.key') } };

const run = (list: unknown[], sets: Record<string, unknown>, args: Record<string, unknown>) => stateAt(applySets({ notes: { list } }, sets, { args }), 'notes.list');
const two = [{ key: 'a', message: 'A', stay: 'long' }, { key: 'b', message: 'B' }];

describe('list edits', () => {
  test('$put adds at the end, leaving out what was not given', () => {
    expect(run(two, put, { key: 'c', message: 'C' })).toEqual([...two, { key: 'c', message: 'C' }]);
  });
  test('$put replaces the item with that key where it stands', () => {
    expect(run(two, put, { key: 'a', message: 'Z' })).toEqual([{ key: 'a', message: 'Z' }, two[1]]);
  });
  test('$change keeps the fields not given', () => {
    expect(run(two, change, { key: 'a', message: 'Z' })).toEqual([{ key: 'a', message: 'Z', stay: 'long' }, two[1]]);
  });
  test('$change of an item that has gone does nothing', () => {
    expect(run(two, change, { key: 'gone', message: 'Z' })).toBe(two);
  });
  test('$drop takes the item out, and leaves the list as it is when there is none', () => {
    expect(run(two, drop, { key: 'a' })).toEqual([two[1]]);
    expect(run(two, drop, { key: 'gone' })).toBe(two);
  });
  test('an edit with no key does nothing', () => {
    for (const sets of [put, change, drop]) expect(run(two, sets, { message: 'Z' })).toBe(two);
  });
});

describe('every write of an action (0211)', () => {
  test('before, sets and failed are each read, one path more than once', () => {
    const action = { before: put, sets: change, failed: drop };
    expect(writesOf(action)).toEqual([...Object.entries(put), ...Object.entries(change), ...Object.entries(drop)]);
    expect(writtenPaths(action)).toEqual(['notes.list', 'notes.list', 'notes.list']);
    expect(isListEdit(put['notes.list'])).toBe(true);
    expect(isListEdit(bind('args.key'))).toBe(false);
  });
});
