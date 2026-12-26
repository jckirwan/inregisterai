/**
 * Constraints judged in the contract layer (0125), with their words from content in the reader's language and region. In a
 * fake DOM (happy-dom). Run by `constraints.test.ts`. Prints one JSON line.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'Event'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
const warned: string[] = [];
console.warn = (...words: unknown[]) => void warned.push(words.map(String).join(' '));

const { createContractLayer } = await import('../../src/contract/layer.ts');
const { constraintMessage } = await import('../../src/contract/messages.ts');

const constraints = {
  'signup.need-password': { rule: 'required' },
  'signup.long-password': { rule: 'min-length', length: 12 },
  'signup.same-password': { rule: 'matches', field: 'password' },
  'signup.some': { rule: 'at-least', min: 1000 },
  'signup.from': { rule: 'at-least', min: '2026-03-09' },
  'signup.unworded': { rule: 'digits' },
};
const words = {
  'constraint.required': 'Fill in this field.',
  'constraint.min-length': { one: 'Type at least {length} character.', other: 'Type at least {length} characters.' },
  'constraint.signup.same-password': 'The two passwords do not match.',
  'constraint.at-least': 'At least {min}.',
};
const messageFor = (name: string, constraint: { rule: string }) => constraintMessage(name, constraint, { words, locale: 'en-NZ' });

const sent: unknown[] = [];
const layer = createContractLayer({
  client: { call: (name: string, input: unknown) => (sent.push([name, input]), Promise.resolve({})) } as never,
  state: { 'signup.draft': { purpose: 'x', shape: { type: 'object', properties: { plan: { type: 'string' } } }, initial: { plan: '' } } } as never,
  constraints,
  actions: {
    'signup.start': { purpose: 'x', call: 'signup.start', must: { password: ['signup.need-password', 'signup.long-password'], again: ['signup.same-password'] } },
    'signup.pick': { purpose: 'x', sets: { 'signup.draft.plan': { $bind: 'args.plan' } }, takes: { type: 'object', properties: { plan: { type: 'string' } } }, must: { plan: ['signup.need-password', 'signup.unworded'] } },
    'signup.draft': { purpose: 'x', call: 'signup.draft' },
    'signup.gone': { purpose: 'x', call: 'signup.draft', must: { password: ['signup.never-named'] } },
  } as never,
  calls: { 'signup.start': { takes: { type: 'object', properties: { password: { type: 'string' }, again: { type: 'string' } } } }, 'signup.draft': {} } as never,
});

document.body.innerHTML = '<form><input name="password" type="password"><input name="again" type="password"><button></button></form>';
const [password, again] = [...document.querySelectorAll('input')] as [HTMLInputElement, HTMLInputElement];
const origin = document.querySelector('button') as unknown as Element;
const typed = (input: HTMLInputElement, value: string): void => {
  input.value = value;
  input.dispatchEvent(new window.Event('input', { bubbles: true }) as unknown as Event);
};
const run = async (action: string, args: Record<string, unknown> = {}, from: Element | undefined = origin) => {
  sent.length = 0;
  const outcome = await layer.run({ action, args, messageFor, ...(from === undefined ? {} : { origin: from }) });
  return { status: outcome.status, field: (outcome as { field?: string }).field ?? null, reason: (outcome as { reason?: string }).reason ?? null, sent: sent.length };
};

const empty = { ...(await run('signup.start')), shown: password.validationMessage };

typed(password, 'short');
const cleared = password.validationMessage;
const short = await run('signup.start');

typed(password, 'long enough words');
typed(again, 'other words');
const differs = { ...(await run('signup.start')), shown: again.validationMessage };
// The other field changes and this one does not: the stale words are taken off.
typed(password, 'other words!');
const stale = again.validationMessage;

typed(again, 'other words!');
const fine = await run('signup.start');

// An action with no rules in the same form is not held back by the words another left.
typed(again, 'no');
await run('signup.start');
const draft = { ...(await run('signup.draft')), shown: again.validationMessage };

// A value in the action's args is held too, and nothing is set.
const argued = await run('signup.start', { password: 'tiny', again: 'tiny' }, undefined);
const set = await run('signup.pick', { plan: '' }, undefined);
const setBad = await run('signup.pick', { plan: 'pro' }, undefined);
const kept = (layer.state.get() as { signup?: { draft?: unknown } }).signup?.draft;
const setGood = await run('signup.pick', { plan: '42' }, undefined);
const now = (layer.state.get() as { signup?: { draft?: unknown } }).signup?.draft;

warned.length = 0;
const gone = { ...(await run('signup.gone')), warned: warned.some(line => line.includes('signup.never-named')) };

const messages = {
  own: constraintMessage('signup.same-password', constraints['signup.same-password'], { words, locale: 'en' }),
  one: constraintMessage('x', { rule: 'min-length', length: 1 }, { words, locale: 'en' }),
  number: constraintMessage('signup.some', constraints['signup.some'], { words, locale: 'de-DE' }),
  day: constraintMessage('signup.from', constraints['signup.from'], { words, locale: 'en-NZ' }),
  missing: constraintMessage('signup.unworded', constraints['signup.unworded'], { words, locale: 'en' }) ?? null,
};

console.log(JSON.stringify({ empty, cleared, short, differs, stale, fine, draft, argued, set, setBad, kept, setGood, now, gone, messages }));
