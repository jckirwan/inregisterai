import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { BlockCard } from '@inregister/definition';
import { expandValue } from '../../definition/src/shorthand.ts';
import { listCards, listContract, WORDS_OF_PAGE } from '../../../tools/state-cost/list-page.ts';
import { addComposite, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const words = { $word: 'plans.choose' } as const;
const record = { type: 'object', properties: { key: { type: 'string' }, pages: { type: 'number' }, genre: { type: 'string' } }, required: ['key'] } as const;

/** A list of records and the filters a person set, held by the composition, and one button that shows what a bind gives. */
const list = (when: unknown): Omit<BlockCard, 'file' | 'kind' | 'purpose'> =>
  ({
    name: 'record-list',
    level: 'block',
    local: {
      records: { shape: { type: 'array', items: record }, start: [] },
      search: { shape: { type: 'object', properties: { min: { type: 'string' }, genres: { type: 'array', items: { type: 'string' } } }, required: ['min', 'genres'] }, start: { min: '', genres: [] } },
    },
    composition: [{ use: 'button', text: { label: words }, when: expandValue(when) }],
  }) as unknown as Omit<BlockCard, 'file' | 'kind' | 'purpose'>;

const problems = (when: unknown) => checkWith(d => addComposite(d, list(when)));
const count = (inner: unknown): unknown => ({ '@local.search.min': 'equals', to: inner });

const where = (tests: unknown): unknown => ({ '@local.records': 'where', tests });

describe('where, sorted and values at the door (0074)', () => {
  test('tests with binds inside them are accepted, and so are the other list helpers', () => {
    const tests = [
      { field: 'pages', is: 'at-least', to: { '@local.search.min': 'read-number' } },
      { field: 'genre', is: 'one-of', to: '@local.search.genres' },
    ];
    expect(codes(problems(where(tests)))).toEqual([]);
    expect(codes(problems({ '@local.records': 'sorted', by: 'pages', direction: 'ascending' }))).toEqual([]);
    expect(codes(problems({ '@local.records': 'values', field: 'genre' }))).toEqual([]);
    expect(codes(problems({ '@local.search': 'count', filled: true }))).toEqual([]);
  });

  test('a bind inside a test that leads nowhere is found', () => {
    expect(codes(problems(where([{ field: 'pages', is: 'at-least', to: '@local.search.max' }])))).toEqual(['IR302']);
  });

  test('a test that is not written as one is refused (IR311)', () => {
    expect(codes(problems(where([{ field: 'pages', is: 'between', to: 1 }])))).toEqual(['IR311']);
    expect(codes(problems(where([{ field: 'pages' }])))).toEqual(['IR311']);
    expect(codes(problems(where([{ field: 'pages', is: 'equals', than: 1 }])))).toEqual(['IR311']);
  });

  test('IR320 a field the items do not have, in a test, in a sort and in values', () => {
    const found = problems(where([{ field: 'pags', is: 'at-least', to: 1 }]));
    expect(codes(found)).toEqual(['IR320']);
    expect(found[0]?.message).toBe('The helper "where" is asked for the field "pags", which the items of "local.records" do not have.');
    expect(found[0]?.fix).toBe('Use one of "key", "pages" and "genre".');
    expect(codes(problems({ '@local.records': 'sorted', by: 'size', direction: 'ascending' }))).toEqual(['IR320']);
    expect(codes(problems({ '@local.records': 'values', field: 'size' }))).toEqual(['IR320']);
    // Empty words sort by nothing, so they name no field.
    expect(codes(problems({ '@local.records': 'sorted', by: '', direction: 'ascending' }))).toEqual([]);
  });

  test('count still refuses words, though it now takes a group', () => {
    expect(codes(problems(count({ '@local.search.min': 'count' })))).toContain('IR317');
  });
});

describe('the sample list page (0074)', () => {
  test('a whole list page written only in the definition passes the check', () => {
    const found = checkWith(d => {
      const contract = listContract();
      Object.assign(d.entries, listCards(d.entries));
      Object.assign(d.contract.state, contract.state);
      Object.assign(d.contract.actions, contract.actions);
      Object.assign(d.contract.calls, contract.calls);
      Object.assign(d.contract.backend.paths, { '/v2/records': { get: { returns: contract.calls['records.list']?.['returns'] } } });
      for (const words of Object.values(d.words)) Object.assign(words, WORDS_OF_PAGE);
    });
    expect(found.filter(one => one.severity === 'error').map(one => `${one.code} ${one.where}: ${one.message}`)).toEqual([]);
  });
});

describe('any of the tests, a search over several fields, and groups at the door (0133)', () => {
  test('a test may name more fields, and the list may pass any test', () => {
    const tests = [{ field: 'genre', also: ['key'], is: 'contains', to: '@local.search.min' }];
    expect(codes(problems(where(tests)))).toEqual([]);
    expect(codes(problems({ '@local.records': 'where', pass: 'any', tests }))).toEqual([]);
    expect(codes(problems({ '@local.records': 'where', pass: 'one', tests }))).toEqual(['IR311']);
  });

  test('IR320 a field in "also" or in "by" that the items do not have', () => {
    expect(codes(problems(where([{ field: 'genre', also: ['titel'], is: 'contains', to: 'a' }])))).toEqual(['IR320']);
    expect(codes(problems({ '@local.records': 'grouped', by: 'genra' }))).toEqual(['IR320']);
  });

  test('grouped is accepted, and its groups have keys to count', () => {
    const grouped = { '@local.records': 'grouped', by: 'genre' };
    expect(codes(problems(grouped))).toEqual([]);
    expect(codes(problems({ '@local.records': 'grouped', by: 'genre', direction: 'ascending' }))).toEqual(['IR311']);
  });
});

describe('a total of one field, of a list and of each group, at the door (0155)', () => {
  const grouped = { '@local.records': 'grouped', by: 'genre', total: 'pages' };

  test('total takes a field of the items, and grouped takes one to add up', () => {
    expect(codes(problems({ '@local.records': 'total', of: 'pages' }))).toEqual([]);
    expect(codes(problems(grouped))).toEqual([]);
  });

  test('IR320 a field to add up that the items do not have', () => {
    expect(codes(problems({ '@local.records': 'total', of: 'pags' }))).toEqual(['IR320']);
    expect(codes(problems({ '@local.records': 'grouped', by: 'genre', total: 'pags' }))).toEqual(['IR320']);
  });

  /** One button for each group, shown when a number the group holds is above nothing. */
  const drawn = (groups: unknown) => {
    const button = { use: 'button', text: { label: words }, each: expandValue(groups), as: 'group', key: { $bind: 'group.key' }, when: expandValue({ '@group.total': 'compare', is: 'above', than: 0 }) };
    return checkWith(d => addComposite(d, { ...list(true), composition: [{ use: 'stack', slots: { items: [button] } }] } as unknown as Omit<BlockCard, 'file' | 'kind' | 'purpose'>));
  };

  test('a group has a total only when one is asked for', () => {
    expect(codes(drawn(grouped))).toEqual([]);
    expect(codes(drawn({ '@local.records': 'grouped', by: 'genre' }))).toEqual(['IR302']);
  });

  test("a site's own helper sorts the groups by their totals, and its cases are proved", () => {
    const own = (by: string) =>
      checkWith(d => {
        (d.helpers as Record<string, unknown>)['records.by-genre'] = {
          purpose: 'The genres with the most pages first.',
          value: { type: 'array', items: record },
          returns: { type: 'array' },
          steps: { groups: expandValue({ '@value': 'grouped', by: 'genre', total: 'pages' }), order: expandValue({ '@steps.groups': 'sorted', by, direction: 'descending' }) },
          gives: { $bind: 'steps.order' },
          cases: [
            {
              value: [{ key: 'a', genre: 'history', pages: 2 }, { key: 'b', genre: 'poetry', pages: 5 }],
              gives: [
                { key: 'poetry', items: [{ key: 'b', genre: 'poetry', pages: 5 }], total: 5 },
                { key: 'history', items: [{ key: 'a', genre: 'history', pages: 2 }], total: 2 },
              ],
            },
          ],
        };
      });
    expect(codes(own('total'))).toEqual([]);
    expect(codes(own('totl'))).toEqual(['IR320']);
  });
});
