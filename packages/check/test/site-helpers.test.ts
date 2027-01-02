/**
 * A site's own helper (0084) in the check: each rule by its code, a private value followed through the steps to the address,
 * the shapes a page is held to, and words that must not hide in a card.
 */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { HELPER_LIMITS } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { traceValues } from '../src/address-flow.ts';
import { check } from '../src/index.ts';
import { checkHelpers } from '../src/helpers.ts';
import { HELPERS } from '../../web/src/helpers.ts';
import { checkWith, codes, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

type Card = Record<string, unknown>;
const bind = ($bind: string, via?: string, args?: Card): Card => ({ $bind, ...(via === undefined ? {} : { via }), ...(args === undefined ? {} : { args }) });
const TWICE: Card = { purpose: 'Twice a number.', value: { type: 'number' }, returns: { type: 'number' }, steps: { twice: bind('value', 'plus', { by: bind('value') }) }, gives: bind('steps.twice'), cases: [{ value: 2, gives: 4 }] };
const said = (helpers: Record<string, Card>): { code: string; message: string; fix?: string }[] => checkHelpers({ ...SAMPLE, helpers: { ...SAMPLE.helpers, ...helpers } } as unknown as Definition);
const only = (over: Card, name = 'sum.twice'): string[] => said({ [name]: { ...TWICE, ...over } }).map(problem => problem.code);

describe('a card of steps', () => {
  test('one that is right says nothing, and may use another', () => {
    expect(only({})).toEqual([]);
    expect(said({ 'sum.twice': TWICE, 'sum.fourfold': { ...TWICE, steps: { two: bind('value', 'sum.twice'), four: bind('steps.two', 'sum.twice') }, gives: bind('steps.four'), cases: [{ value: 2, gives: 8 }] } })).toEqual([]);
  });

  const wrong: [string, Card, string][] = [
    ['reads the page', { steps: { twice: bind('state.session.chosenPlan', 'count') } }, 'IR322'],
    ['reads the page from an arg inside an arg', { steps: { twice: bind('value', 'plus', { by: { a: [bind('data.plans')] } }) } }, 'IR322'],
    ['reads a step below it', { steps: { twice: bind('steps.later', 'plus', { by: 1 }), later: bind('value', 'plus', { by: 1 }) } }, 'IR302'],
    ['reads an arg it does not take', { steps: { twice: bind('args.by', 'plus', { by: 1 }) } }, 'IR302'],
    ['uses a helper that is not there', { steps: { twice: bind('value', 'double') } }, 'IR310'],
    ['hands an operation what it does not take', { steps: { twice: bind('value', 'plus', { by: 'two' }) } }, 'IR311'],
    ['passes an operation the wrong kind', { steps: { twice: bind('value', 'count') } }, 'IR317'],
    ['is a step with no helper', { steps: { twice: bind('value') } }, 'IR322'],
    ['is typed text in place of a step', { steps: { twice: 'value * 2' } }, 'IR322'],
    ['uses the picture registry', { steps: { twice: bind('value', 'picture-file') } }, 'IR322'],
    ['writes words with a formatter', { gives: { $bind: 'value', as: 'money' } }, 'IR322'],
    ['asks for a shared word', { gives: { $word: 'nav.pricing' } }, 'IR322'],
    ['gives another shape than it says', { returns: { type: 'string' }, cases: [{ value: 2, gives: 'four' }] }, 'IR322'],
    ['does not say what it gives', { returns: {} }, 'IR322'],
    ['says nothing of which step it gives', { gives: undefined }, 'IR322'],
    ['says it keeps a shape', { keepsShape: true }, 'IR318'],
    ['has too many steps', { steps: Object.fromEntries(Array.from({ length: HELPER_LIMITS.steps + 1 }, (_, at) => [`s${at}`, bind('value', 'plus', { by: at })])), gives: bind('steps.s1') }, 'IR324'],
    ['has too many cases', { cases: Array.from({ length: HELPER_LIMITS.cases + 1 }, () => ({ value: 2, gives: 4 })) }, 'IR324'],
    ['gives a wrong answer', { cases: [{ value: 2, gives: 5 }] }, 'IR325'],
  ];
  for (const [name, over, code] of wrong) test(`${code} one that ${name}`, () => expect([...new Set(only(over))]).toEqual([code]));

  test("a shipped name cannot be given steps, and the runner would not read them", () => {
    const found = said({ total: { ...SAMPLE.helpers['total'], steps: TWICE['steps'], gives: TWICE['gives'] } as unknown as Card });
    expect(found.map(problem => problem.code)).toEqual(['IR319']);
  });

  test('a wrong answer says the case, what it gave and what the card says', () => {
    expect(said({ 'sum.twice': { ...TWICE, cases: [{ value: 2, gives: 4 }, { value: 3, gives: 7 }] } })[0]?.message).toBe('A worked case of the helper "sum.twice" gives 6, but its card says 7.');
  });

  test('a helper is run again when one it uses changes', () => {
    const uses = { 'sum.more': { ...TWICE, steps: { more: bind('value', 'sum.by') }, gives: bind('steps.more'), cases: [{ value: 1, gives: 2 }] } };
    const by = (one: number): Card => ({ ...TWICE, steps: { more: bind('value', 'plus', { by: one }) }, gives: bind('steps.more'), cases: [{ value: 0, gives: one }] });
    expect(said({ ...uses, 'sum.by': by(1) })).toEqual([]);
    expect(said({ ...uses, 'sum.by': by(2) }).map(problem => problem.code)).toEqual(['IR325']);
  });
});

describe('the bound: a helper is for a tone, a label or a count', () => {
  const EMPTY = { type: 'array', items: {} };
  const over = (helpers: Record<string, Card>): { took: number; codes: string[] } => {
    const definition = { ...SAMPLE, helpers: { ...SAMPLE.helpers, ...helpers } } as unknown as Definition;
    const started = performance.now();
    const problems = checkHelpers(definition);
    return { took: performance.now() - started, codes: [...new Set(problems.map(problem => problem.code))] };
  };

  test('eight helpers deep, eight steps wide, in an action that sets the address: refused, and at once', () => {
    const helpers: Record<string, Card> = {};
    let below = 'plus';
    for (let depth = 0; depth < 8; depth += 1) {
      helpers[`x.h${depth}`] = { ...TWICE, purpose: `p${depth}`, steps: Object.fromEntries(Array.from({ length: 8 }, (_, at) => [`s${at}`, bind('value', below, below === 'plus' ? { by: at + 1 } : {})])), gives: bind('steps.s0') };
      below = `x.h${depth}`;
    }
    toTheAddress(bind('local.held.name'), {});
    const plain = performance.now();
    toTheAddress(bind('local.held.name'), {});
    const usual = performance.now() - plain;
    const started = performance.now();
    expect(toTheAddress(bind('local.held.name', 'match', { to: '', then: '', else: bind('local.held.name', below) }), helpers)).toContain('IR324');
    expect(performance.now() - started - usual).toBeLessThan(1000);
  });

  test('cases that ask for a great deal of work are stopped', () => {
    const tests = Array.from({ length: 8 }, () => ({ field: 'f', is: 'not-one-of', to: bind('value') }));
    const steps = Object.fromEntries(['a', 'b', 'c', 'd'].map(step => [step, bind('value', 'where', { tests })]));
    const rows = Array.from({ length: 500 }, () => ({}));
    const found = over({ 'x.slow': { purpose: 'p', value: EMPTY, returns: EMPTY, steps, gives: bind('steps.d'), cases: [{ value: rows, gives: rows }] } });
    expect(found.codes).toEqual(['IR324']);
    expect(found.took).toBeLessThan(500);
  });

  test('the most a registration may hold adds about a tenth of a second at most: every helper, each at the end of its work', () => {
    const rows = Array.from({ length: 150 }, (_, at) => ({ f: `w${(at * 77) % 150}` }));
    const dear: Record<string, (seed: number) => Card> = {
      sorted: () => bind('value', 'sorted', { by: 'f', direction: 'ascending' }),
      kept: () => bind('value', 'kept', { keys: bind('value') }),
      values: () => bind('value', 'values', { field: 'f' }),
      contains: () => bind('value', 'where', { tests: [1, 2, 3].map(() => ({ field: 'f', is: 'contains', to: 'w' })) }),
    };
    for (const [, step] of Object.entries(dear)) {
      const helpers = Object.fromEntries(
        Array.from({ length: HELPER_LIMITS.helpers }, (_, seed) => [`x.h${seed}`, { purpose: 'p', value: EMPTY, returns: EMPTY, steps: { a: bind('value', 'taken', { count: seed + 1 }), b: step(seed), c: step(seed), d: step(seed), e: step(seed), f: step(seed) }, gives: bind('steps.a'), cases: [{ value: rows, gives: rows.slice(0, seed + 1) }] }]),
      );
      over({});
      // Measured at about 25 ms on a laptop at rest; the room is for a machine that runs other tests beside this one.
      expect(over(helpers).took).toBeLessThan(400);
    }
  });

  test('IR324 more helpers than a definition may have, and none of them is worked out', () => {
    expect(over(Object.fromEntries(Array.from({ length: 5000 }, (_, at) => [`many.a${at}`, TWICE]))).codes).toEqual(['IR324']);
  });

  test('IR324 one bind on a page that nests a helper in itself, on its own or inside the product\'s', () => {
    const big = { purpose: 'p', value: { type: 'string' }, takes: { type: 'object', properties: { a: { type: 'string' } } }, returns: { type: 'string' }, steps: { one: bind('args.a', 'join', { with: bind('args.a') }), two: bind('steps.one', 'join', { with: bind('steps.one') }) }, gives: bind('steps.two'), cases: [{ value: '', args: { a: 'x' }, gives: 'x x x x' }] };
    let nested: Card = bind('props.w');
    for (let depth = 0; depth < 3; depth += 1) nested = bind('props.w', 'x.big', { a: nested });
    const found = (value: Card): string[] => codes(checkWith(definition => {
      definition.helpers['x.big'] = big as never;
      definition.entries['try-block'] = { name: 'try-block', level: 'block', kind: 'composition', file: 'x', purpose: 'A try.', props: { type: 'object', properties: { w: { type: 'string' } }, required: ['w'] }, composition: [{ use: 'text', text: { text: value } }] } as never;
    }));
    expect(found(nested)).toEqual(['IR324']);
    expect(found(bind('props.w', 'or', { else: nested }))).toContain('IR324');
    expect(found(bind('props.w', 'x.big', { a: bind('props.w') }))).toEqual([]);
  });

  test('IR324 a bare @args holds every arg', () => {
    const steps = { one: bind('args', 'or', { else: '' }), two: bind('steps.one', 'or', { else: '' }) };
    expect(only({ value: { type: 'string' }, takes: { type: 'object', properties: { a: { type: 'string' } } }, returns: { type: 'array' }, steps, gives: Array.from({ length: 5 }, () => bind('steps.two')), cases: [{ value: '', args: { a: 'x' }, gives: Array.from({ length: 5 }, () => ({ a: 'x' })) }] })).toEqual(['IR324']);
  });

  test('a list looked through with four tests is no growth, though their names and words are typed', () => {
    const tests = ['a', 'b', 'c', 'd'].map(field => ({ field, is: 'equals', to: 'yes' }));
    expect(only({ value: EMPTY, returns: EMPTY, steps: { one: bind('value', 'where', { tests }) }, gives: bind('steps.one'), cases: [{ value: [], gives: [] }] })).toEqual([]);
  });

  test('IR313 a case in a language the definition does not have', () => {
    expect(only({ cases: [{ value: 2, gives: 4, language: 'en-x-a1' }] })).toEqual(['IR313']);
    expect(only({ cases: [{ value: 2, gives: 4, language: 'fr' }] })).toEqual([]);
  });
});

describe('IR184 the parts of a card everything reads', () => {
  const broken = (change: (definition: Record<string, Card>, whole: Definition) => void): string[] => {
    const copy = structuredClone(SAMPLE) as Definition;
    change(copy.entries as unknown as Record<string, Card>, copy);
    return codes(check(copy));
  };
  for (const value of [undefined, 5, null, [], {}, '', '  ']) {
    test(`a purpose that is ${JSON.stringify(value)}, on a page, a block, a variant set or a helper (a behaviour has IR150)`, () => {
      const helpers = { ...SAMPLE.helpers, 'sum.twice': { ...TWICE, purpose: value } } as never;
      expect(codes(check({ ...SAMPLE, helpers }))).toEqual(['IR184']);
      expect(broken(entries => void ((entries['team-page'] as Card)['purpose'] = value))).toEqual(['IR184']);
      expect(broken(entries => void ((entries['tabs'] as Card)['purpose'] = value))).toEqual(['IR184']);
      expect(broken((_, whole) => void ((whole.behaviours?.['dismiss'] as unknown as Card)['purpose'] = value))).toEqual(['IR150']);
      expect(broken((_, whole) => void ((Object.values(whole.variants ?? {})[0] as unknown as Card)['purpose'] = value))).toEqual(['IR184']);
    });
  }

  test('one nothing could read is said, and the check goes on', () => {
    expect(broken(entries => void ((entries['tabs'] as Card)['composition'] = 5))).toContain('IR184');
    expect(broken(entries => void ((entries['tabs'] as Card)['aliases'] = [5]))).toContain('IR184');
    for (const slots of [{ body: {} }, 'body', [1]]) expect(broken(entries => void ((entries['tabs'] as Card)['slots'] = slots))).toContain('IR184');
    expect(broken((_, whole) => void ((whole.contract.calls['plans.list'] as unknown as Card)['backend'] = null))).toContain('IR184');
    expect(codes(check({ ...SAMPLE, helpers: { ...SAMPLE.helpers, 'sum.twice': { ...TWICE, cases: [null] } } } as never))).toEqual(['IR184']);
    expect(codes(check({ ...SAMPLE, helpers: { ...SAMPLE.helpers, 'sum.twice': { ...TWICE, returns: undefined } } } as never))).toEqual(['IR184']);
  });
});

/** The sample with a slice kept in the page's address, set from what `read` gives, and the helpers it goes through. */
function toTheAddress(read: Card, helpers: Record<string, Card>, each: Card = {}): string[] {
  return codes(checkWith(definition => {
    Object.assign(definition.helpers, helpers);
    // A slice, an action and a page of their own: the sample's pages hand a call's answer to its own action.
    const slice = { purpose: 'Test.', initial: { word: '' }, shape: { type: 'object', properties: { word: { type: 'string' } } }, address: { word: 'word' } };
    const action = { purpose: 'Test.', takes: { type: 'object', properties: { word: { type: 'string' } }, required: ['word'] }, sets: { 'picked.word': bind('args.word') } };
    (definition.contract.state as Card)['picked'] = slice;
    (definition.contract.actions as Card)['picked.set'] = action;
    (definition.owners as Card)['picked'] = { name: 'picked', file: 'state/picked.json', purpose: 'Test.', slices: { picked: slice }, actions: { 'picked.set': action }, extra: [] };
    definition.entries['try-block'] = {
      name: 'try-block', level: 'block', kind: 'composition', file: 'compositions/try-block.json', purpose: 'A try.',
      local: { held: { shape: { type: 'object', properties: { token: { type: 'string' }, name: { type: 'string' } } }, start: { token: '', name: '' } }, other: { shape: { type: 'object', properties: { token: { type: 'string' }, name: { type: 'string' } } }, start: { token: '', name: '' } }, rows: { shape: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, name: { type: 'string' }, tag: { type: 'string' }, more: {} } } }, start: [] }, tags: { shape: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, name: { type: 'string' }, tag: { type: 'string' } } } }, start: [] }, plain: { shape: { type: 'string' }, start: '' } },
      composition: [{ use: 'button', text: { label: { $word: 'plans.choose' } }, on: { press: { action: 'picked.set', args: { word: read } } }, ...each }],
    } as never;
    const page = definition.entries['pricing-page'] as unknown as { composition: unknown[]; address: string[] };
    page.address = ['picked'];
    page.composition.push({ use: 'try-block' });
  }));
}

describe('IR661 a private value cannot reach the address by way of a helper', () => {
  const picks = (path: string, via = 'or', args: Card = { else: '' }): Card => ({ purpose: 'A field.', value: { type: 'object', properties: { token: { type: 'string' }, name: { type: 'string' } } }, returns: { type: 'string' }, steps: { one: bind(path, via, args) }, gives: bind('steps.one'), cases: [{ value: { token: 'a', name: 'a' }, gives: 'a' }] });

  test('a field its steps read, straight or through another helper of the site\'s own', () => {
    expect(toTheAddress(bind('local.held', 'pick.one'), { 'pick.one': picks('value.token') })).toEqual(['IR661']);
    expect(toTheAddress(bind('local.held', 'pick.two'), { 'pick.one': picks('value.token'), 'pick.two': picks('value', 'pick.one', {}) })).toEqual(['IR661']);
  });

  test('a field an operation is told to read, in a step or on the page', () => {
    expect(toTheAddress(bind('local.held', 'pick.one'), { 'pick.one': picks('value', 'at', { key: 'token' }) })).toEqual(['IR661']);
    expect(toTheAddress(bind('local.held', 'at', { key: 'token' }), {})).toEqual(['IR661']);
  });

  const at = (key: unknown): Card => bind('value', 'at', { key });
  const card = (steps: Card, gives: unknown = bind('steps.one'), takes?: Card): Card => ({ ...picks('value.name'), steps, gives, ...(takes === undefined ? {} : { takes }), cases: [{ value: { token: 'a', name: 'a' }, ...(takes === undefined ? {} : { args: { f: 'name' } }), gives: 'a' }] });
  const F = { type: 'object', properties: { f: { type: 'string' } }, required: ['f'] };
  const tests = (field: unknown): Card => ({ all: bind('value', 'or', { else: [] }), some: bind('steps.all', 'where', { tests: field }), one: bind('steps.some', 'match', { to: [], then: 'a', else: 'b' }) });

  // Every way a field's name can be made: none of them is read here, so each is taken to be a secret.
  const made: [string, Card, Card?][] = [
    ['handed over as an arg', card({ one: at(bind('args.f')) }, undefined, F), { f: 'token' }],
    ['picked by a match step', card({ k: bind('value.name', 'match', { to: 'zz', then: 'name', else: 'token' }), one: at(bind('steps.k')) })],
    ['the else of an or', card({ one: at(bind('value.none', 'or', { else: 'token' })) })],
    ['put together by a join', card({ k: bind('value.name', 'join', { with: 'x' }), one: at(bind('steps.k')) })],
    ['taken from a list by its place', card({ k: bind('value', 'or', { else: '' }), one: at(bind('steps.k.0')) })],
    ['the field to sort by', card({ s: bind('value', 'sorted', { by: bind('args.f'), direction: 'ascending' }), one: bind('value.name', 'or', { else: bind('steps.s.0') }) }, undefined, F), { f: 'token' }],
    ['the field whose values are asked for', card({ s: bind('value', 'values', { field: bind('args.f') }), one: bind('value.name', 'or', { else: bind('steps.s.0') }) }, undefined, F), { f: 'token' }],
  ];
  for (const [how, helper, args] of made) {
    test(`a name ${how}`, () => expect(toTheAddress(bind('local.held', 'pick.one', args), { 'pick.one': helper })).toContain('IR661'));
  }

  test('a name in the tests of a list, typed, made, or with the whole list of tests handed over', () => {
    for (const field of [[{ field: 'token', is: 'filled', to: true }], [{ field: bind('args.f'), is: 'filled', to: true }], [bind('args.f')], bind('args.f')]) {
      expect(toTheAddress(bind('local.held', 'pick.one', { f: 'token' }), { 'pick.one': card(tests(field), undefined, F) })).toContain('IR661');
    }
  });

  test('a field read from what an earlier step gave, or from a whole list', () => {
    expect(toTheAddress(bind('local.held', 'pick.one'), { 'pick.one': card({ all: bind('value', 'or', { else: '' }), one: bind('steps.all.token', 'or', { else: '' }) }) })).toContain('IR661');
    // A step may be called what it likes: only what is read from it counts.
    expect(toTheAddress(bind('local.held', 'pick.one'), { 'pick.one': card({ token: bind('value.name', 'or', { else: '' }) }, bind('steps.token')) })).toEqual([]);
  });

  test('a group to compare with, its field put in by with-field', () => {
    for (const key of ['token', bind('value.name')]) {
      expect(toTheAddress(bind('local.held', 'pick.one'), { 'pick.one': card({ made: bind('value', 'with-field', { key, to: 'a' }), is: bind('value', 'equals', { to: bind('steps.made') }), one: bind('steps.is', 'match', { to: true, then: 'a', else: 'b' }) }) })).toContain('IR661');
    }
  });

  test('a field named in what a helper gives, compared on the page or in another helper', () => {
    const O = { type: 'object', properties: { token: { type: 'string' }, name: { type: 'string' } } };
    const made = { purpose: 'A guess.', value: O, returns: O, steps: { n: bind('value.name', 'or', { else: 'g' }) }, gives: { token: 'guess', name: bind('steps.n') }, cases: [{ value: { token: 'a', name: 'b' }, gives: { token: 'guess', name: 'b' } }] };
    expect(toTheAddress(bind('local.held', 'match', { to: bind('local.held', 'x.made'), then: 'yes', else: 'no' }), { 'x.made': made })).toContain('IR661');
    const ask = card({ g: bind('value', 'x.made'), q: bind('value', 'equals', { to: bind('steps.g') }), one: bind('steps.q', 'match', { to: true, then: 'yes', else: 'no' }) });
    expect(toTheAddress(bind('local.held', 'pick.one'), { 'x.made': made, 'pick.one': ask })).toContain('IR661');
  });

  test('a private group compared whole with another group, on the page and inside a helper', () => {
    expect(toTheAddress(bind('local.held', 'match', { to: bind('local.other'), then: 'yes', else: 'no' }), {})).toEqual(['IR661']);
    expect(toTheAddress(bind('local.other', 'match', { to: bind('local.held'), then: 'yes', else: 'no' }), {})).toEqual(['IR661']);
    const any = { purpose: 'The same.', takes: { type: 'object', properties: { o: {} } }, returns: { type: 'string' }, steps: { q: bind('value', 'equals', { to: bind('args.o') }), one: bind('steps.q', 'match', { to: true, then: 'yes', else: 'no' }) }, gives: bind('steps.one'), cases: [{ value: 1, args: { o: 1 }, gives: 'yes' }] };
    expect(toTheAddress(bind('local.held', 'pick.one', { o: bind('local.other') }), { 'pick.one': any })).toContain('IR661');
  });

  const same = (one: string, other: string): Card => bind(one, 'match', { to: bind(other), then: 'yes', else: 'no' });
  const rows = (as: string): Card => ({ each: bind('local.rows'), as, key: bind(`${as}.key`) });

  test('two values whose shapes nobody says are not taken to be safe', () => {
    expect(toTheAddress(same('row.more', 'row.more'), {}, rows('row'))).toContain('IR661');
    const where = (field: string, to: Card): Card => bind('local.rows', 'where', { tests: [{ field, is: 'equals', to }] });
    const count = (list: Card): Card => bind('local.plain', 'match', { to: list, then: 'yes', else: 'no' });
    expect(toTheAddress(count(where('more', bind('row.more'))), {}, rows('row'))).toContain('IR661');
    expect(toTheAddress(count(where('name', bind('row.more'))), {}, rows('row'))).not.toContain('IR661');
    expect(toTheAddress(same('row.more', 'local.plain'), {}, rows('row'))).not.toContain('IR661');
  });

  test('a wide shape is read once, however many tests are compared with it', () => {
    const wide = { type: 'object', properties: Object.fromEntries(Array.from({ length: 8000 }, (_, at) => [`f${at}`, { type: 'string' }])) };
    const tests = Array.from({ length: 4000 }, (_, at) => ({ field: `f${at}`, is: 'equals', to: bind('props.wide') }));
    const definition = structuredClone(SAMPLE) as Definition;
    (definition.entries as unknown as Card)['try-wide'] = { name: 'try-wide', level: 'block', kind: 'composition', file: 'x', purpose: 'A try.', props: { type: 'object', properties: { wide, rows: { type: 'array', items: {} } } }, composition: [{ use: 'text', text: { text: bind('props.rows', 'where', { tests }) } }] };
    (definition.entries['pricing-page'] as unknown as { composition: unknown[] }).composition.push({ use: 'try-wide' });
    const started = performance.now();
    traceValues(definition);
    // About 0.06 s on a laptop at rest. Read again for each test, it took 20.
    expect(performance.now() - started).toBeLessThan(2000);
  });

  test('plain fields of the items of a list may go', () => {
    expect(toTheAddress(same('row.name', 'row.tag'), {}, rows('row'))).not.toContain('IR661');
  });

  test('an item put in a list from elsewhere is not taken to have the shape of the list', () => {
    const through = (via: string, args: Card): Card => ({ each: bind('local.tags', via, args), as: 'row', key: bind('row.key') });
    expect(toTheAddress(same('row.name', 'row.tag'), {}, through('taken', { count: 2 }))).not.toContain('IR661');
    for (const [via, args] of [['added', { with: bind('local.held') }], ['toggled', { item: bind('local.held') }]] as const)
      expect(toTheAddress(same('row.name', 'row.tag'), {}, through(via, args))).toContain('IR661');
  });

  test('a loop variable is not read as the state, setting or local value it shares a name with', () => {
    // `local.plain` is words, but here `local` is an item, and nobody says what its `more` is.
    for (const name of ['local', 'props', 'state', 'args']) expect(toTheAddress(same(`${name}.more`, `${name}.more`), {}, rows(name))).toContain('IR661');
    expect(toTheAddress(same('local.name', 'local.more'), {}, rows('local'))).not.toContain('IR661');
  });

  test('one plain field of it compared with another may go', () => {
    expect(toTheAddress(bind('local.held.name', 'match', { to: bind('local.other.name'), then: 'yes', else: 'no' }), {})).toEqual([]);
    expect(toTheAddress(bind('local.held', 'match', { to: '', then: 'yes', else: 'no' }), {})).toEqual([]);
    const F = { type: 'object', properties: { f: { type: 'string' } } };
    expect(toTheAddress(bind('local.held', 'pick.one', { f: 'a' }), { 'pick.one': card({ q: bind('value.name', 'equals', { to: bind('args.f') }), one: bind('steps.q', 'match', { to: bind('steps.q'), then: 'a', else: 'b' }) }, undefined, F) })).not.toContain('IR661');
  });

  test('a yes or no about a whole group, told by a group typed in', () => {
    expect(toTheAddress(bind('local.held', 'match', { to: { token: 'a', name: 'b' }, then: 'yes', else: 'no' }), {})).toEqual(['IR661']);
  });

  test('a name made on the page, with no helper of the site\'s own', () => {
    expect(toTheAddress(bind('local.held', 'at', { key: bind('local.held.name', 'or', { else: 'token' }) }), {})).toEqual(['IR661']);
  });

  test('every operation that takes the name of a field is known to the rule', () => {
    const naming = Object.entries(SAMPLE.helpers).filter(([, helper]) => /name of the field|"format":"field-of-value"/.test(JSON.stringify(helper.takes ?? {}))).map(([name]) => name);
    expect(naming.sort()).toEqual(['at', 'average', 'by-day', 'computed', 'grid-rows', 'grouped', 'grouped-levels', 'least', 'most', 'numbered', 'pivot', 'share-cells', 'sorted', 'total', 'values', 'where', 'with-field']);
    expect(Object.keys(HELPERS)).toEqual(expect.arrayContaining(naming));
  });

  test('a secret named in the fields a test also reads, or grouped by, is seen as one a test names', () => {
    const over = (step: Card): string[] => toTheAddress(bind('local.held', 'pick.one'), { 'pick.one': card({ all: bind('value', 'or', { else: [] }), some: step, one: bind('steps.some', 'match', { to: [], then: 'a', else: 'b' }) }) });
    const where = (also: readonly string[]): Card => bind('steps.all', 'where', { tests: [{ field: 'name', also, is: 'contains', to: 'a' }] });
    expect(over(where(['token']))).toEqual(['IR661']);
    expect(over(where(['name']))).toEqual([]);
    expect(over(bind('steps.all', 'grouped', { by: 'token' }))).toEqual(['IR661']);
    expect(over(bind('steps.all', 'grouped', { by: 'name' }))).toEqual([]);
    expect(over(bind('steps.all', 'grouped', { by: 'name', total: 'token' }))).toEqual(['IR661']);
    expect(over(bind('steps.all', 'grouped', { by: 'name', total: 'name' }))).toEqual([]);
  });

  test('a secret named as the depth of a tree of rows, or in a pivot table, is seen too', () => {
    const over = (step: Card): string[] => toTheAddress(bind('local.held', 'pick.one'), { 'pick.one': card({ all: bind('value', 'or', { else: [] }), some: step, one: bind('steps.some', 'match', { to: [], then: 'a', else: 'b' }) }) });
    const rows = (level: string): Card => bind('steps.all', 'grid-rows', { columns: [{ key: 'name' }], part: 'keys', level });
    expect(over(rows('token'))).toEqual(['IR661']);
    expect(over(rows('depth'))).toEqual([]);
    // A page asks for a pivot table itself: a helper of the site's own cannot hold one (IR324).
    const pivot = (args: Readonly<Record<string, string>>): boolean => toTheAddress(bind('local.held', 'pivot', { by: 'name', values: 'name', ...args }), {}).includes('IR661');
    expect(pivot({})).toBe(false);
    for (const arg of ['by', 'across', 'values']) expect(pivot({ [arg]: 'token' })).toBe(true);
  });

  test('a field that is no secret may go', () => {
    expect(toTheAddress(bind('local.held', 'pick.one'), { 'pick.one': picks('value.name') })).toEqual([]);
  });
});

describe('where a page uses one', () => {
  const NAME: Card = { purpose: 'How a number stands.', value: { type: 'number' }, returns: { enum: ['muted', 'danger'] }, steps: { low: bind('value', 'compare', { is: 'below', than: 3 }), name: bind('steps.low', 'match', { to: true, then: 'danger', else: 'muted' }) }, gives: bind('steps.name'), cases: [{ value: 1, gives: 'danger' }, { value: 5, gives: 'muted' }] };
  const used = (node: Card, helper = NAME): string[] => codes(checkWith(definition => {
    definition.helpers['how.low'] = helper as never;
    definition.entries['try-block'] = { name: 'try-block', level: 'block', kind: 'composition', file: 'compositions/try-block.json', purpose: 'A try.', props: { type: 'object', properties: { left: { type: 'integer' }, name: { type: 'string' } }, required: ['left', 'name'] }, composition: [node] } as never;
  }));
  const words = { text: { $word: 'plans.choose' } };

  test('its answer is held to the setting it goes to, and what it is passed to its value', () => {
    expect(used({ use: 'text', props: { tone: bind('props.left', 'how.low') }, text: words })).toEqual([]);
    expect(used({ use: 'text', props: { align: bind('props.left', 'how.low') }, text: words })).toEqual(['IR105']);
    expect(used({ use: 'text', props: { tone: bind('props.name', 'how.low') }, text: words })).toEqual(['IR317']);
    expect(used({ use: 'text', props: { tone: bind('props.left', 'how.low', { few: 1 }) }, text: words })).toEqual(['IR311']);
  });

  test('IR201 a name typed in its card is not shown as words, but a shared word may be picked by it', () => {
    expect(used({ use: 'text', text: { text: bind('props.left', 'how.low') } })).toEqual(['IR201']);
    expect(used({ use: 'text', text: { text: bind('props.name', 'or', { else: bind('props.left', 'how.low') }) } })).toContain('IR201');
    expect(used({ use: 'text', text: { text: { $word: 'nosuch', select: bind('props.left', 'how.low') } } })).toEqual(['IR205']);
  });
});
