/**
 * A site's own helper (0084): the steps a page runs, what the runner refuses by itself, and that no odd value from a backend
 * stops a page. The door refuses these cards too; here each is handed straight to the runner, as if the door had been missed.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { HELPER_LIMITS, SHIPPED_HELPERS, stepsProblem } from '@inregister/definition';
import type { Bind, Helper } from '@inregister/definition';
import { runHelper } from '../src/helpers.ts';
import { BIND_WORK, withWork } from '../src/work.ts';
import { resolveValue } from '../src/render/resolve.ts';
import { SAMPLE_HELPERS } from './sample-helpers.ts';

const bind = ($bind: string, via?: string, args?: Record<string, unknown>): Bind => ({ $bind, ...(via === undefined ? {} : { via }), ...(args === undefined ? {} : { args }) });
const card = (steps: Record<string, Bind>, gives: unknown, returns: Helper['returns'] = {}): Helper => ({ purpose: 'A test.', returns, steps, gives, cases: [] });

const tone = card(
  {
    low: bind('value', 'compare', { is: 'below', than: bind('args.few') }),
    none: bind('value', 'compare', { is: 'at-most', than: 0 }),
    some: bind('steps.low', 'match', { to: true, then: 'warning', else: 'success' }),
    tone: bind('steps.none', 'match', { to: true, then: 'danger', else: bind('steps.some') }),
  },
  bind('steps.tone'),
  { enum: ['danger', 'warning', 'success'] },
);

const said = spyOn(console, 'error').mockImplementation(() => undefined);
afterEach(() => said.mockClear());

describe("a site's own helper", () => {
  test('gives what its steps work out, and one may use another', () => {
    const cards = { 'stock.tone': tone, 'stock.first': card({ first: bind('value', 'at', { key: 'left' }), tone: bind('steps.first', 'stock.tone', { few: bind('args.few') }) }, bind('steps.tone')) };
    for (const [value, gives] of [[0, 'danger'], [3, 'warning'], [9, 'success']] as const) {
      expect(runHelper('stock.tone', value, { few: 5 }, 'en', cards)).toBe(gives);
      expect(runHelper('stock.first', { left: value }, { few: 5 }, 'en', cards)).toBe(gives);
    }
  });

  test('a page reads it as any other helper, and a changed card is worked out again for the same value', () => {
    const list = [1, 2, 3];
    const use = bind('item.list', 'list.size');
    const at = (by: number): unknown => resolveValue(use, { vars: { item: { list } }, language: { id: 'en', words: {}, helpers: { 'list.size': card({ size: bind('value', 'count'), more: bind('steps.size', 'plus', { by }) }, bind('steps.more')) } } } as never);
    expect(at(1)).toBe(4);
    expect(at(2)).toBe(5);
  });

  test('a name that is not there still throws, and one every object has is not there', () => {
    expect(() => runHelper('no.such', 1, {})).toThrow('There is no helper named "no.such".');
    expect(() => runHelper('constructor', 1, {}, 'en', {})).toThrow();
  });
});

describe('what the runner refuses by itself', () => {
  const nothing = (cards: Record<string, Helper>, name = 'a.a', value: unknown = 'x', args = {}): void => {
    const started = performance.now();
    expect(runHelper(name, value, args, 'en', cards)).toBeNull();
    expect(performance.now() - started).toBeLessThan(500);
  };

  test('one that reaches itself, straight or through another', () => {
    nothing({ 'a.a': card({ one: bind('value', 'a.a') }, bind('steps.one')) });
    nothing({ 'a.a': card({ one: bind('value', 'or', { else: bind('value', 'a.b') }) }, 0), 'a.b': card({ one: bind('value', 'a.a') }, 0) });
  });

  test('one that doubles what it holds: by steps, by lists, by groups, by what it gives, and through others', () => {
    const doubling = (via: string, args: (last: Bind) => Record<string, unknown>): Record<string, Bind> => Object.fromEntries(Array.from({ length: HELPER_LIMITS.steps }, (_, at) => {
      const last = bind(at === 0 ? 'value' : `steps.s${at - 1}`);
      return [`s${at}`, bind(last.$bind, via, args(last))];
    }));
    nothing({ 'a.a': card(doubling('join', last => ({ with: last })), bind(`steps.s${HELPER_LIMITS.steps - 1}`)) });
    nothing({ 'a.a': card(doubling('added', last => ({ with: last })), bind(`steps.s${HELPER_LIMITS.steps - 1}`)) }, 'a.a', [1]);
    nothing({ 'a.a': card(doubling('or', last => ({ else: [last, last] })), bind(`steps.s${HELPER_LIMITS.steps - 1}`)) }, 'a.a', null);
    nothing({ 'a.a': card(doubling('with-field', last => ({ key: 'k', to: { a: last, b: last } })), bind(`steps.s${HELPER_LIMITS.steps - 1}`)) }, 'a.a', {});
    nothing({ 'a.a': card({ one: bind('value', 'or', { else: 0 }) }, Array.from({ length: HELPER_LIMITS.holds + 1 }, () => bind('steps.one'))) });
    const chain: Record<string, Helper> = { 'a.z': card({ one: bind('value', 'join', { with: bind('value') }) }, bind('steps.one')) };
    let last = 'a.z';
    for (let at = 0; at < 30; at += 1) chain[(last = `a.${String.fromCharCode(97 + (at % 25))}${at}`)] = card({ one: bind('value', Object.keys(chain).at(-1) as string), two: bind('steps.one', Object.keys(chain).at(-1) as string) }, bind('steps.two'));
    nothing(chain, last);
  });

  test('too many steps, and too many once the helpers inside are written out', () => {
    const many = (count: number, via = 'not'): Record<string, Bind> => Object.fromEntries(Array.from({ length: count }, (_, at) => [`s${at}`, bind('value', via)]));
    nothing({ 'a.a': card(many(HELPER_LIMITS.steps + 1), 1) });
    const cards = { 'a.a': card(many(5, 'a.b'), 1), 'a.b': card(many(HELPER_LIMITS.steps), 1) };
    expect(stepsProblem('a.a', cards)).toMatchObject({ kind: 'written' });
    nothing(cards);
  });

  test('it says the name once, and never the value', () => {
    const cards = { 'loud.one': card({ one: bind('value', 'loud.one') }, bind('steps.one')) };
    for (let times = 0; times < 3; times += 1) runHelper('loud.one', 'a private word', {}, 'en', cards);
    expect(said.mock.calls.map(String)).toEqual(['InRegisterAi: the helper "loud.one" could not run, so it gives nothing: it reaches itself.']);
  });
});

describe('each value that goes through a site\'s helper may do only so much work', () => {
  const rows = (count: number): unknown[] => Array.from({ length: count }, (_, at) => ({ f: { at } }));
  const tests = Array.from({ length: HELPER_LIMITS.holds }, () => ({ field: 'f', is: 'not-one-of', to: bind('value') }));
  const slow = card({ one: bind('value', 'where', { tests }) }, bind('steps.one'), { type: 'array' });
  const read = (use: unknown, item: unknown, helpers: Record<string, Helper> = {}): unknown => resolveValue(use, { vars: { item }, language: { id: 'en', words: {}, helpers } } as never);

  test('rows by tests by the length of a list: a long one is stopped, and gives nothing', () => {
    expect(runHelper('x.slow', rows(20), {}, 'en', { 'x.slow': slow })).toHaveLength(20);
    const started = performance.now();
    expect(runHelper('x.slow', rows(20_000), {}, 'en', { 'x.slow': slow })).toBeNull();
    expect(performance.now() - started).toBeLessThan(5000);
  });

  test('one that runs out takes nothing from the values after it, and is said once, by its name and never its value', () => {
    const helpers = { 'x.tired': slow, 'stock.tone': tone };
    const list = { list: rows(20_000), left: 3 };
    for (let draw = 0; draw < 2; draw += 1) {
      expect(read(bind('item.list', 'x.tired'), list, helpers)).toBeNull();
      expect(read(bind('item.left', 'stock.tone', { few: 5 }), list, helpers)).toBe('warning');
      expect(read(bind('item.list', 'count'), list, helpers)).toBe(20_000);
    }
    expect(said.mock.calls).toHaveLength(1);
    expect(String(said.mock.calls[0]?.[0])).toContain('"x.tired"');
  });

  test('3,500 rows, each with a sensible helper, all draw', () => {
    const picked = Array.from({ length: 3500 }, (_, at) => `id-${at}`);
    const helpers = { 'row.mark': card({ is: bind('args.picked', 'holds', { item: bind('value') }), mark: bind('steps.is', 'match', { to: true, then: 'on', else: 'off' }) }, bind('steps.mark'), { type: 'string' }) };
    const use = bind('item.id', 'row.mark', { picked: bind('item.picked') });
    const drawn = picked.map((id, at) => read(use, { id: at % 2 === 0 ? id : `no-${at}`, picked }, helpers));
    expect(drawn.filter(mark => mark === 'on')).toHaveLength(1750);
    expect(drawn.filter(mark => mark === 'off')).toHaveLength(1750);
  });

  test("the product's own helpers have no such limit, however long the words", () => {
    const post = 'm'.repeat(3_000_000);
    expect(read(bind('item.post', 'join', { with: 'read' }), { post })).toBe(`${post} read`);
    expect(read(bind('item.none', 'or', { else: 'words' }), {})).toBe('words');
  });

  test('a helper nested in itself, or in one of the product\'s, cannot grow without end', () => {
    const big = { 'x.big': card({ one: bind('args.a', 'join', { with: bind('args.a') }), two: bind('steps.one', 'join', { with: bind('steps.one') }) }, bind('steps.two')) };
    let nested = bind('item.w');
    for (let depth = 0; depth < 14; depth += 1) nested = depth % 3 === 2 ? bind('item.none', 'or', { else: nested }) : bind('item.w', 'x.big', { a: nested });
    expect(letters(read(nested, { w: 'x' }, big))).toBeLessThan(BIND_WORK / 8);
  });

  test('large lists a real page has are nowhere near it', () => {
    const many = Array.from({ length: 5000 }, (_, at) => ({ key: `k${at}`, name: `Name ${(at * 7919) % 5000}`, n: at }));
    withWork(BIND_WORK / 10, () => {
      expect(runHelper('sorted', many, { by: 'name', direction: 'ascending' })).toHaveLength(5000);
      expect(runHelper('where', many, { tests: [{ field: 'n', is: 'at-least', to: 2500 }, { field: 'name', is: 'contains', to: 'name' }] })).toHaveLength(2500);
    });
  });
});

describe("the product's helpers are quick by themselves", () => {
  const quick = (run: () => unknown, gives: unknown): void => {
    const started = performance.now();
    expect(run()).toEqual(gives);
    expect(performance.now() - started).toBeLessThan(1000);
  };
  const wide = Object.fromEntries(Array.from({ length: 100_000 }, (_, at) => [`k${at}`, 1]));
  const small = Array.from({ length: 10_000 }, () => ({ k0: 1 }));

  test('10,000 small groups against one of 100,000 fields, either way round and one level in', () => {
    quick(() => runHelper('holds', small, { item: wide }), false);
    quick(() => runHelper('kept', small, { keys: [wide] }), []);
    quick(() => runHelper('holds', small.map(one => ({ in: one })), { item: { in: wide } }), false);
  });

  test('a long run of letters sought in a longer one', () => {
    const a = (count: number): string => 'a'.repeat(count);
    const list = [...Array.from({ length: 20 }, () => ({ f: a(80_000) })), { f: `${a(30_000)}b${a(30_000)}` }];
    quick(() => (runHelper('where', list, { tests: [{ field: 'f', is: 'contains', to: `${a(20_000)}b${a(20_000)}` }] }) as unknown[]).length, 1);
  });

  test('a long search finds what a plain one does', () => {
    for (let seed = 1; seed < 400; seed += 1) {
      const pick = (count: number, by: number): string => Array.from({ length: count }, (_, at) => ((at * by * seed) % 7 < 3 ? 'a' : 'b')).join('');
      const [text, sought] = [pick(300, 3) + pick(200, 5), seed % 2 === 0 ? pick(70 + (seed % 9), 3) : pick(70, 5)];
      expect((runHelper('where', [{ f: text }], { tests: [{ field: 'f', is: 'contains', to: sought }] }) as unknown[]).length === 1).toBe(text.includes(sought));
    }
  });
});

test('no helper prints what it was handed', () => {
  const warned = spyOn(console, 'warn').mockImplementation(() => undefined);
  runHelper('page-window', 1, { count: 9, part: 'middle', to: '//ann@private.example/?page=' });
  runHelper('a.a', 'ann@private.example', {}, 'ann@private.example', { 'a.a': card({ one: bind('value', 'sorted', { by: 'x', direction: 'ascending' }) }, bind('steps.one')) });
  runHelper('a.b', [{ x: 'b' }, { x: 'a' }], {}, 'ann@private.example', { 'a.b': card({ one: bind('value', 'sorted', { by: 'x', direction: 'ascending' }) }, bind('steps.one')) });
  const printed = [...warned.mock.calls, ...said.mock.calls].flat().map(String).join('\n');
  warned.mockRestore();
  expect(printed).toContain('"a.b" could not run');
  expect(printed).not.toContain('private');
});

describe('an answer nobody checked', () => {
  const deep = (): unknown => {
    let value: unknown = 'end';
    for (let at = 0; at < 5000; at += 1) value = { value };
    return value;
  };
  const odd: unknown[] = [undefined, null, Number.NaN, Infinity, '', '<script>', true, [], [null], {}, { toString: 1, valueOf: 2 }, JSON.parse('{ "__proto__": { "left": 1 }, "constructor": 3 }'), Object.create(null), Array.from({ length: 2000 }, (_, at) => ({ key: at })), 'x'.repeat(100_000), deep(), Symbol('s'), 10n];

  test('never throws, and never gives a kind the card does not say', () => {
    const cards = { 'stock.tone': tone, 'a.list': card({ all: bind('value', 'values', { field: 'constructor' }) }, bind('steps.all'), { type: 'array' }), 'a.name': card({ one: bind('value', 'or', { else: '' }) }, bind('steps.one'), { type: 'string' }) };
    for (const value of odd) {
      expect(['danger', 'warning', 'success', null]).toContain(runHelper('stock.tone', value, { few: value }, 'en', cards) as string);
      const list = runHelper('a.list', value, {}, 'en', cards);
      expect(list === null || Array.isArray(list)).toBe(true);
      const name = runHelper('a.name', value, {}, 'en', cards);
      expect(name === null || typeof name === 'string').toBe(true);
    }
  });

  test('a read finds only what a value holds itself', () => {
    const cards = { 'a.a': card({ one: bind('value.constructor.name', 'or', { else: 'none' }), two: bind('value.length', 'or', { else: 0 }) }, [bind('steps.one'), bind('steps.two')]) };
    expect(runHelper('a.a', {}, {}, 'en', cards)).toEqual(['none', 0]);
    expect(runHelper('a.a', [1, 2], {}, 'en', cards)).toEqual(['none', 2]);
  });
});

/** How many letters a value holds, wherever they are. */
const letters = (value: unknown): number => (typeof value === 'string' ? value.length : typeof value === 'object' && value !== null ? Object.entries(value).reduce((sum, [key, one]) => sum + (Array.isArray(value) ? 0 : key.length) + letters(one), 0) : 0);

test("no operation of the product gives more of what it is handed than its line in the runner's table says", () => {
  // Each worked case is run again with one input made very long. What comes out is held to what the measure allows.
  const BIG = `/${'y'.repeat(10_000)}`;
  for (const name of SHIPPED_HELPERS) {
    for (const example of SAMPLE_HELPERS[name]?.cases ?? []) {
      const args = (example.args ?? {}) as Record<string, unknown>;
      for (const place of ['value', ...Object.keys(args)]) {
        const given = place === 'value' ? example.value : args[place];
        for (const big of [BIG, [BIG], { key: BIG }, Array.isArray(given) ? [...given, { key: BIG }] : BIG]) {
          // Only the input being tried is read, so what the measure counts is that one.
          const steps = { one: place === 'value' ? bind('value', name) : bind('steps.none', name, { [place]: bind(`args.${place}`) }) };
          let gave: unknown;
          try {
            gave = runHelper(name, place === 'value' ? big : example.value, place === 'value' ? args : { ...args, [place]: big }, 'en');
          } catch {
            continue;
          }
          const most = measured(steps, place === 'value' ? 'value' : `args.${place}`);
          expect({ name, place, within: letters(gave) <= most * BIG.length + 2000 }).toEqual({ name, place, within: true });
        }
      }
    }
  }
});

test('the most links one page window gives is what the table says', () => {
  let most = 0;
  for (let count = 0; count < 30; count += 1) {
    for (let page = 0; page <= count + 1; page += 1) {
      for (const part of ['first', 'middle', 'last']) most = Math.max(most, letters(runHelper('page-window', page, { count, part, to: `/${'z'.repeat(1000)}?page=` })));
    }
  }
  expect(Math.floor(most / 1000)).toBe(measured({ one: bind('steps.none', 'page-window', { to: bind('args.to') }) }, 'args.to'));
});

test('the part "all" of a page window, or a part from a value, is measured as its most links', () => {
  for (const part of ['all', bind('args.part')]) {
    expect(measured({ one: bind('steps.none', 'page-window', { to: bind('args.to'), part: part as never }) }, 'args.to')).toBe(500);
  }
  expect(runHelper('page-window', 1, { count: 10_000, part: 'all', to: '/p?page=' })).toHaveLength(500);
});

/** How often one step may hold an input: it is given over and over until the measure refuses, and says how many that made. */
function measured(steps: Record<string, Bind>, what: string): number {
  for (let copies = 1; copies <= HELPER_LIMITS.holds + 1; copies += 1) {
    const found = stepsProblem('a.a', { 'a.a': card(steps, Array.from({ length: copies }, () => bind('steps.one'))) });
    if (found?.kind === 'holds' && found.what === what) return found.is / copies;
  }
  return 0;
}
