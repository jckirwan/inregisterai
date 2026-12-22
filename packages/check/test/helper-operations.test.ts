import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import type { BlockCard, Definition } from '@inregister/definition';
import { addComposite, checkWith, codes, WHOLE_CHECK_LIMIT } from './helpers.ts';
import type { Mutable } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const words = { $word: 'plans.choose' } as const;
const bind = (path: string, via?: string, args?: Record<string, unknown>): Record<string, unknown> => ({ $bind: path, ...(via === undefined ? {} : { via }), ...(args === undefined ? {} : { args }) });
const item = { type: 'object', properties: { key: { type: 'string' }, label: { type: 'string' } }, required: ['key', 'label'] } as const;
const items = { type: 'array', items: item } as const;
const keys = { type: 'array', items: { type: 'string' } } as const;

type Composite = Omit<BlockCard, 'file' | 'kind' | 'purpose'>;

/** Two lists and the keys ticked, held by the composition itself, and a button that moves every ticked item across. */
const transfer = (move: readonly unknown[]): Composite =>
  ({
    name: 'two-lists',
    level: 'block',
    local: {
      left: { shape: items, start: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }] },
      right: { shape: items, start: [] },
      ticked: { shape: keys, start: [] },
    },
    composition: [
      {
        use: 'stack',
        slots: {
          items: [
            { use: 'button', text: { label: words }, on: { press: move } },
          ],
        },
      },
    ],
  }) as unknown as Composite;

/** The three steps of a move: the target gains the ticked items, the source loses them, the ticks are cleared. */
const MOVE = [
  { set: { 'local.right': bind('local.right', 'added', { with: bind('local.left', 'kept', { keys: bind('local.ticked') }) }) } },
  { set: { 'local.left': bind('local.left', 'dropped', { keys: bind('local.ticked') }) } },
  { set: { 'local.ticked': [] } },
];

function problemsOf(card: Composite, change: (d: Mutable<Definition>) => void = () => undefined): string[] {
  return codes(
    checkWith(d => {
      addComposite(d, card);
      change(d);
    }),
  );
}

describe('the list, number and group helpers compose through args (0069)', () => {
  test('a transfer move in three steps is accepted: added with kept, dropped, then the ticks cleared', () => {
    expect(problemsOf(transfer(MOVE))).toEqual([]);
  });

  test('a stepper marks a step done when its place is before the current one, with no positions typed in', () => {
    const stepper = {
      name: 'steps-done',
      level: 'block',
      props: { type: 'object', properties: { steps: items, active: { type: 'integer' } }, required: ['steps', 'active'] },
      composition: [
        {
          use: 'stack',
          slots: {
            items: [
              {
                each: bind('props.steps'),
                as: 'step',
                key: bind('step.key'),
                use: 'text',
                when: bind('props.active', 'compare', { is: 'above', than: bind('step.key', 'place-of', { in: bind('props.steps') }) }),
                text: { text: words },
              },
            ],
          },
        },
      ],
    } as unknown as Composite;
    expect(problemsOf(stepper)).toEqual([]);
  });

  test('a helper that keeps its value\'s shape carries it: kept rows set into a list of keys is refused (IR309)', () => {
    const wrong = [{ set: { 'local.ticked': bind('local.left', 'kept', { keys: bind('local.ticked') }) } }];
    const card = { ...transfer(wrong), composition: [{ use: 'button', text: { label: words }, on: { press: wrong } }] } as unknown as Composite;
    expect(problemsOf(card)).toEqual(['IR309']);
    // The keys of the ticked rows are words, so they fit.
    const right = [{ set: { 'local.ticked': bind('local.left', 'keys') } }];
    expect(problemsOf({ ...card, composition: [{ use: 'button', text: { label: words }, on: { press: right } }] } as unknown as Composite)).toEqual([]);
  });

  test('IR317 a value the helper does not take: counting a yes or no', () => {
    const card = {
      ...transfer([]),
      local: { open: { shape: { type: 'boolean' }, start: false }, many: { shape: { type: 'integer' }, start: 0 } },
      composition: [{ use: 'button', text: { label: words }, on: { press: [{ set: { 'local.many': bind('local.open', 'count') } }] } }],
    } as unknown as Composite;
    const found = checkWith(d => addComposite(d, card));
    expect(codes(found)).toEqual(['IR317']);
    expect(found[0]?.message).toBe('"local.open" is passed through the helper "count", which takes a list, but "local.open" is yes or no.');
  });

  test('IR317 holds inside args too: comparing words with a number', () => {
    const card = {
      ...transfer([]),
      local: { name: { shape: { type: 'string' }, start: '' }, ahead: { shape: { type: 'boolean' }, start: false } },
      composition: [{ use: 'button', text: { label: words }, on: { press: [{ set: { 'local.ahead': bind('local.name', 'compare', { is: 'below', than: 3 }) } }] } }],
    } as unknown as Composite;
    expect(problemsOf(card)).toEqual(['IR317']);
  });

  test('IR313 a worked case whose value does not fit the helper\'s value; null stands for a value left out', () => {
    const found = checkWith(d => {
      const count = d.helpers['count'];
      if (count === undefined) throw new Error('no count');
      count.cases = [...count.cases, { value: 'abc', gives: 0 }, { value: null, gives: 0 }];
    });
    // IR319 as well: a shipped card with a case added is no longer the product's own.
    expect(codes(found)).toEqual(['IR313', 'IR319']);
  });
});

describe('a site combines the product\'s helpers and cannot add its own (0069)', () => {
  test('IR318 a helper the product does not ship has no code on any platform', () => {
    const found = checkWith(d => {
      d.helpers['double'] = { purpose: 'Twice a number.', value: { type: 'number' }, returns: { type: 'number' }, cases: [{ value: 2, gives: 4 }] };
    });
    expect(codes(found)).toEqual(['IR318']);
    expect(found[0]?.where).toBe('helpers.json: double');
  });

  test('IR318 holds for a helper that brings code or steps of its own (0084 is not built)', () => {
    for (const own of [{ targets: { web: 'double.ts' } }, { code: 'value => value * 2' }, { steps: { twice: { $bind: 'value', via: 'plus', args: { by: { $bind: 'value' } } } }, gives: '@steps.twice' }]) {
      const found = checkWith(d => {
        d.helpers['double'] = { purpose: 'Twice a number.', value: { type: 'number' }, returns: { type: 'number' }, cases: [{ value: 2, gives: 4 }], ...own };
      });
      expect(codes(found)).toEqual(['IR318']);
    }
  });

  test('every helper the sample declares is one the product ships', () => {
    expect(codes(checkWith(() => undefined))).toEqual([]);
  });
});
