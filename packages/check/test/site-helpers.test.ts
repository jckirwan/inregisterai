/**
 * A site's own helper (0084) in the check: each rule by its code, a private value followed through the steps to the address,
 * the shapes a page is held to, and words that must not hide in a card.
 */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { HELPER_LIMITS } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { checkHelpers } from '../src/helpers.ts';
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

/** The sample with a slice kept in the page's address, set from what `read` gives, and the helpers it goes through. */
function toTheAddress(read: Card, helpers: Record<string, Card>): string[] {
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
      local: { held: { shape: { type: 'object', properties: { token: { type: 'string' }, name: { type: 'string' } } }, start: { token: '', name: '' } } },
      composition: [{ use: 'button', text: { label: { $word: 'plans.choose' } }, on: { press: { action: 'picked.set', args: { word: read } } } }],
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
