import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { BlockCard, Helper } from '@inregister/definition';
import { addComposite, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const bind = (path: string, via?: string, args?: Record<string, unknown>): Record<string, unknown> => ({ $bind: path, ...(via === undefined ? {} : { via }), ...(args === undefined ? {} : { args }) });

describe('a shipped helper name carries the product\'s own card (0069, IR319)', () => {
  const redeclare = (name: string, change: (card: Helper) => Helper): ReturnType<typeof checkWith> =>
    checkWith(d => {
      const card = d.helpers[name] as Helper | undefined;
      if (card === undefined) throw new Error(`no helper ${name}`);
      d.helpers[name] = change(card) as (typeof d.helpers)[string];
    });

  test('a card of its own for a shipped name is refused', () => {
    const found = redeclare('count', () => ({ purpose: 'The count, as words.', value: { type: 'array' }, returns: { type: 'string' }, cases: [{ value: ['a'], gives: '1' }] }));
    // The data-grid recipe raises a count as a number, so a card that gives words no longer fits there, twice.
    expect(codes(found)).toEqual(['IR146', 'IR146', 'IR319']);
    expect(found.find(problem => problem.code === 'IR319')?.where).toBe('helpers.json: count');
  });

  test('any one difference is refused: the shapes, keepsShape, the words or the cases', () => {
    expect(codes(redeclare('count', card => ({ ...card, returns: { type: 'number' } })))).toEqual(['IR319']);
    expect(codes(redeclare('keys', card => ({ ...card, keepsShape: true })))).toEqual(['IR319']);
    expect(codes(redeclare('count', card => ({ ...card, purpose: 'Something else.' })))).toEqual(['IR319']);
    expect(codes(redeclare('count', card => ({ ...card, cases: card.cases.slice(0, 1) })))).toEqual(['IR319']);
  });

  test('the same card with its fields in another order is the same card', () => {
    expect(codes(redeclare('count', card => Object.fromEntries(Object.entries(card).reverse()) as unknown as Helper))).toEqual([]);
  });
});

const rows = { type: 'array', items: { type: 'object', properties: { key: { type: 'string' } }, required: ['key'] } } as const;
const person = { type: 'object', properties: { name: { type: 'string' }, age: { type: 'integer' } }, required: ['name', 'age'] } as const;
const words = { type: 'array', items: { type: 'string' } } as const;

/** A composition that runs one step on a press, over a few local values. */
const step = (target: string, value: Record<string, unknown>): string[] =>
  codes(
    checkWith(d => {
      addComposite(d, {
        name: 'one-step',
        level: 'block',
        local: {
          person: { shape: person, start: { name: 'Ada', age: 36 } },
          scores: { shape: { type: 'object', values: { type: 'integer' } }, start: {} },
          whole: { shape: { type: 'integer' }, start: 1 },
          part: { shape: { type: 'number' }, start: 0.5 },
          size: { shape: { enum: [1, 2, 3] }, start: 1 },
          field: { shape: { enum: ['name', 'age'] }, start: 'name' },
          anyField: { shape: { type: 'string' }, start: 'name' },
          names: { shape: words, start: [] },
          rows: { shape: rows, start: [] },
        },
        composition: [{ use: 'button', text: { label: { $word: 'plans.choose' } }, on: { press: [{ set: { [target]: value } }] } }],
      } as unknown as Omit<BlockCard, 'file' | 'kind' | 'purpose'>);
    }),
  );

describe('with-field holds what it is handed to the field\'s shape (IR311)', () => {
  const set = (key: unknown, to: unknown, local = 'person'): string[] => step(`local.${local}`, bind(`local.${local}`, 'with-field', { key, to }));

  test('a value of the field\'s shape passes, typed or bound', () => {
    expect(set('age', 40)).toEqual([]);
    expect(set('name', bind('local.anyField'))).toEqual([]);
    expect(set('ada', 3, 'scores')).toEqual([]);
  });

  test('a value of another shape is refused, typed or bound', () => {
    expect(set('age', 'forty')).toEqual(['IR311']);
    expect(set('age', 1.5)).toEqual(['IR311']);
    expect(set('age', bind('local.anyField'))).toEqual(['IR311']);
    expect(set('ada', 'high', 'scores')).toEqual(['IR311']);
  });

  test('a field the group does not have is refused', () => {
    expect(set('nickname', 'Countess')).toEqual(['IR311']);
  });

  test('a key bound to a fixed set of fields is held to each of them', () => {
    expect(set(bind('local.field'), 'Grace')).toEqual(['IR311']);
  });

  test('a key that can be any words says nothing about the field, so it is let by', () => {
    expect(set(bind('local.anyField'), 3)).toEqual([]);
  });
});

describe('plus gives a whole number only when it can only give one', () => {
  const set = (local: string, args: Record<string, unknown>): string[] => step(`local.${local}`, bind(`local.${local}`, 'plus', args));

  test('whole steps and bounds keep a whole number', () => {
    expect(set('whole', { by: 1, least: 0, most: 10 })).toEqual([]);
    expect(set('whole', { by: bind('local.whole') })).toEqual([]);
  });

  test('a fraction, typed or bound, does not fit a whole number', () => {
    expect(set('whole', { by: 0.5 })).toEqual(['IR309']);
    expect(set('whole', { by: 1, most: 9.5 })).toEqual(['IR309']);
    expect(set('whole', { by: 1, least: 0.5 })).toEqual(['IR309']);
    expect(set('whole', { by: bind('local.part') })).toEqual(['IR309']);
  });

  test('a fraction is fine on any number', () => {
    expect(set('part', { by: 0.5 })).toEqual([]);
  });

  test('a fixed set of numbers is left only when the bounds hold the answer inside it', () => {
    expect(set('size', { by: 1 })).toEqual(['IR309']);
    expect(set('size', { by: 1, least: 1, most: 3 })).toEqual([]);
    expect(set('size', { by: 1, least: 1, most: 4 })).toEqual(['IR309']);
  });
});

describe('toggled and added hold the items they are handed to the list\'s items (IR311)', () => {
  test('an item of another shape is refused', () => {
    expect(step('local.names', bind('local.names', 'toggled', { item: 'ada' }))).toEqual([]);
    expect(step('local.names', bind('local.names', 'toggled', { item: 3 }))).toEqual(['IR311']);
    expect(step('local.names', bind('local.names', 'toggled', { item: bind('local.whole') }))).toEqual(['IR311']);
  });

  test('added items of another shape are refused', () => {
    expect(step('local.rows', bind('local.rows', 'added', { with: [{ key: 'a' }] }))).toEqual([]);
    expect(step('local.rows', bind('local.rows', 'added', { with: bind('local.names') }))).toEqual(['IR311']);
    expect(step('local.names', bind('local.names', 'added', { with: [1] }))).toEqual(['IR311']);
  });
});

describe('grid-rows with part rows gives rows of the shape it was handed (#375)', () => {
  const page = (part: string): Record<string, unknown> => bind('local.rows', 'grid-rows', { columns: [{ key: 'key' }], page: 2, size: 1, part });

  test('a page of rows is still rows', () => {
    expect(step('local.rows', page('rows'))).toEqual([]);
    expect(step('local.names', page('rows'))).toEqual(['IR309']);
  });

  test('the keys of a page are words', () => {
    expect(step('local.names', page('keys'))).toEqual([]);
    expect(step('local.rows', page('keys'))).toEqual(['IR309']);
  });
});

describe('toggled and added take an item written out with bound fields (IR311)', () => {
  const set = (via: string, args: Record<string, unknown>): string[] => step('local.rows', bind('local.rows', via, args));

  test('a bound field of the right shape passes', () => {
    expect(set('toggled', { item: { key: bind('local.anyField') } })).toEqual([]);
    expect(set('added', { with: [{ key: bind('local.anyField') }] })).toEqual([]);
  });

  test('a field of another shape is refused, typed or bound', () => {
    expect(set('toggled', { item: { key: 3 } })).toEqual(['IR311']);
    expect(set('toggled', { item: { key: bind('local.whole') } })).toEqual(['IR311']);
    expect(set('added', { with: [{ key: bind('local.whole') }] })).toEqual(['IR311']);
  });
});
