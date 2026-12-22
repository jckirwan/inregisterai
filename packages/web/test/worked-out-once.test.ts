import { describe, expect, test } from 'bun:test';
import { resolveValue } from '../src/render/resolve.ts';
import type { Scope } from '../src/render/resolve.ts';

/** A page's scope holding a list of books and one bound. */
const scope = (books: unknown, most: unknown): Scope => ({ props: { books, most }, text: {}, content: undefined, data: {}, state: undefined, vars: {}, slots: {} });

const books = [{ key: 'a', pages: 30 }, { key: 'b', pages: 50 }];
const bind = { $bind: 'props.books', via: 'where', args: { tests: [{ field: 'pages', is: 'at-most', to: { $bind: 'props.most' } }] } } as const;

describe('a helper over a list is worked out again only when something it reads changed (0074)', () => {
  test('the same list and the same args give the very same answer, though the args are read again', () => {
    const first = resolveValue(bind, scope(books, 40));
    expect(first).toEqual([books[0]]);
    expect(resolveValue(bind, scope(books, 40))).toBe(first);
  });

  test('a changed arg that keeps the same items gives the old list back, so nothing below has anything to do', () => {
    const first = resolveValue(bind, scope(books, 40));
    expect(resolveValue(bind, scope(books, 45))).toBe(first);
    expect(resolveValue(bind, scope(books, 60))).toEqual(books);
  });

  test('a new list is worked out afresh', () => {
    const first = resolveValue(bind, scope(books, 40));
    const next = [{ key: 'a', pages: 99 }, books[1]];
    expect(resolveValue(bind, scope(next, 40))).toEqual([]);
    expect(resolveValue(bind, scope(books, 40))).toEqual(first as unknown[]);
  });
});
