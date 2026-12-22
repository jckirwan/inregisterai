import { describe, expect, test } from 'bun:test';
import { resolveValue } from '../src/render/resolve.ts';
import type { Scope } from '../src/render/resolve.ts';

/** A page's scope holding a list of records and one bound. */
const scope = (rooms: unknown, most: unknown): Scope => ({ props: { rooms, most }, text: {}, content: undefined, data: {}, state: undefined, vars: {}, slots: {} });

const rooms = [{ key: 'a', price: 30 }, { key: 'b', price: 50 }];
const bind = { $bind: 'props.rooms', via: 'where', args: { tests: [{ field: 'price', is: 'at-most', to: { $bind: 'props.most' } }] } } as const;

describe('a helper over a list is worked out again only when something it reads changed (0074)', () => {
  test('the same list and the same args give the very same answer, though the args are read again', () => {
    const first = resolveValue(bind, scope(rooms, 40));
    expect(first).toEqual([rooms[0]]);
    expect(resolveValue(bind, scope(rooms, 40))).toBe(first);
  });

  test('a changed arg that keeps the same items gives the old list back, so nothing below has anything to do', () => {
    const first = resolveValue(bind, scope(rooms, 40));
    expect(resolveValue(bind, scope(rooms, 45))).toBe(first);
    expect(resolveValue(bind, scope(rooms, 60))).toEqual(rooms);
  });

  test('a new list is worked out afresh', () => {
    const first = resolveValue(bind, scope(rooms, 40));
    const next = [{ key: 'a', price: 99 }, rooms[1]];
    expect(resolveValue(bind, scope(next, 40))).toEqual([]);
    expect(resolveValue(bind, scope(rooms, 40))).toEqual(first as unknown[]);
  });
});
