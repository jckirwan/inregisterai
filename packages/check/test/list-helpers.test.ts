import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { BlockCard } from '@inregister/definition';
import { expandValue } from '../../definition/src/shorthand.ts';
import { listCards, listContract, WORDS_OF_PAGE } from '../../../tools/state-cost/list-page.ts';
import { addComposite, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const words = { $word: 'plans.choose' } as const;
const record = { type: 'object', properties: { key: { type: 'string' }, price: { type: 'number' }, area: { type: 'string' } }, required: ['key'] } as const;

/** A list of records and the filters a person set, held by the composition, and one button that shows what a bind gives. */
const list = (when: unknown): Omit<BlockCard, 'file' | 'kind' | 'purpose'> =>
  ({
    name: 'record-list',
    level: 'block',
    local: {
      records: { shape: { type: 'array', items: record }, start: [] },
      search: { shape: { type: 'object', properties: { min: { type: 'string' }, areas: { type: 'array', items: { type: 'string' } } }, required: ['min', 'areas'] }, start: { min: '', areas: [] } },
    },
    composition: [{ use: 'button', text: { label: words }, when: expandValue(when) }],
  }) as unknown as Omit<BlockCard, 'file' | 'kind' | 'purpose'>;

const problems = (when: unknown) => checkWith(d => addComposite(d, list(when)));
const count = (inner: unknown): unknown => ({ '@local.search.min': 'equals', to: inner });

const where = (tests: unknown): unknown => ({ '@local.records': 'where', tests });

describe('where, sorted and values at the door (0074)', () => {
  test('tests with binds inside them are accepted, and so are the other list helpers', () => {
    const tests = [
      { field: 'price', is: 'at-least', to: { '@local.search.min': 'read-number' } },
      { field: 'area', is: 'one-of', to: '@local.search.areas' },
    ];
    expect(codes(problems(where(tests)))).toEqual([]);
    expect(codes(problems({ '@local.records': 'sorted', by: 'price', direction: 'ascending' }))).toEqual([]);
    expect(codes(problems({ '@local.records': 'values', field: 'area' }))).toEqual([]);
    expect(codes(problems({ '@local.search': 'count', filled: true }))).toEqual([]);
  });

  test('a bind inside a test that leads nowhere is found', () => {
    expect(codes(problems(where([{ field: 'price', is: 'at-least', to: '@local.search.max' }])))).toEqual(['IR302']);
  });

  test('a test that is not written as one is refused (IR311)', () => {
    expect(codes(problems(where([{ field: 'price', is: 'between', to: 1 }])))).toEqual(['IR311']);
    expect(codes(problems(where([{ field: 'price' }])))).toEqual(['IR311']);
    expect(codes(problems(where([{ field: 'price', is: 'equals', than: 1 }])))).toEqual(['IR311']);
  });

  test('IR319 a field the items do not have, in a test, in a sort and in values', () => {
    const found = problems(where([{ field: 'prise', is: 'at-least', to: 1 }]));
    expect(codes(found)).toEqual(['IR319']);
    expect(found[0]?.message).toBe('The helper "where" is asked for the field "prise", which the items of "local.records" do not have.');
    expect(found[0]?.fix).toBe('Use one of "key", "price" and "area".');
    expect(codes(problems({ '@local.records': 'sorted', by: 'size', direction: 'ascending' }))).toEqual(['IR319']);
    expect(codes(problems({ '@local.records': 'values', field: 'size' }))).toEqual(['IR319']);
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
