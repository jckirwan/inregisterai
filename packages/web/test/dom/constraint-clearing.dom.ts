/**
 * Clearing always wins over a slice's rules (0125, 0060): no rule keeps a visitor's value, or its message, once they have
 * gone. In a fake DOM (happy-dom). Run by `constraints.test.ts`. Prints one JSON line.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/' });
for (const name of ['window', 'document', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'Event', 'sessionStorage', 'localStorage'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
console.warn = () => undefined;

const { createContractLayer } = await import('../../src/contract/layer.ts');
const { stateAt, withStateAt } = await import('../../src/contract/store.ts');

const string = { type: 'string' };
const constraints = { 'account.need': { rule: 'required' }, 'account.five': { rule: 'at-least', min: 5 }, 'cart.need': { rule: 'required' }, 'account.long': { rule: 'min-length', length: 20 } };
// Both visitor rules refuse what the slice starts with: an empty required name, and a count under its least.
const slices = {
  account: { purpose: 'x', shape: { type: 'object', properties: { name: string, count: { type: 'number' } } }, initial: { name: '', count: 0 }, visitor: true, keep: 'tab', must: { name: ['account.need'], count: ['account.five'] } },
  // Anyone's slice with a rule, round one of the visitor's own.
  cart: { purpose: 'x', shape: { type: 'object', properties: { note: string } }, initial: { note: '' }, must: { note: ['cart.need'] } },
  'cart.mine': { purpose: 'x', shape: { type: 'object', properties: { item: string } }, initial: { item: '' }, visitor: true },
};
const actions = {
  'account.clear': { purpose: 'x', sets: { 'account.name': '' } },
  'account.short': { purpose: 'x', takes: { type: 'object', properties: { name: string } }, call: 'me.send', must: { name: ['account.long'] } },
  'account.send': { purpose: 'x', call: 'me.send' },
};
const calls = { 'me.send': { purpose: 'x', backend: { method: 'POST', path: '/m', api: 'me' }, takes: { type: 'object', properties: { name: string } }, returns: { type: 'object' } } };
const apis = { me: { purpose: 'x', base: { $setting: 'me.url' }, session: { source: 'visitor-session' } } };
const plan = { owners: { app: { provides: [...Object.keys(slices), ...Object.keys(actions)], slices: Object.keys(slices), hasCode: false, wait: 1000 } }, names: Object.fromEntries([...Object.keys(slices), ...Object.keys(actions)].map(name => [name, 'app'])), always: ['app'], pages: {} };

const OLD = 'Old Visitor';
const ONE = '1'.repeat(32);
const TWO = '2'.repeat(32);
const later = (): Promise<void> => new Promise(done => setTimeout(done, 20));
let made = 0;

async function signedIn() {
  const session = { signedIn: true, subject: ONE, silent: false, refuse: false };
  const keepAs = `clearing-${(made += 1)}`;
  const layer = createContractLayer({
    client: {
      call: () => (session.refuse ? Promise.reject(Object.assign(new Error('no'), { status: 401 })) : Promise.resolve({})),
      session: () => (session.silent ? new Promise(() => undefined) : Promise.resolve({ signedIn: session.signedIn, subject: session.subject })),
      signOut: async () => undefined,
    } as never,
    state: slices as never,
    constraints,
    actions: actions as never,
    calls: calls as never,
    apis: apis as never,
    plan,
    keepAs,
  });
  await layer.visitor.check();
  const write = (path: string, value: unknown): void => layer.state.set(withStateAt(layer.state.get(), path, value));
  write('account', { name: OLD, count: 9 });
  write('cart.mine', { item: OLD });
  const held = (): string => JSON.stringify([stateAt(layer.state.get(), 'account'), stateAt(layer.state.get(), 'cart.mine')]);
  return { layer, session, keepAs, write, held };
}

/** What is held after a path clears the visitor, and whether storage still has anything of theirs. */
async function after(clear: (at: Awaited<ReturnType<typeof signedIn>>) => unknown) {
  const at = await signedIn();
  const before = at.held().includes(OLD);
  await clear(at);
  await later();
  const kept = window.sessionStorage.getItem(`${at.keepAs}:account`) ?? '';
  const result = { before, held: at.held(), kept: kept.includes(OLD) };
  at.layer.close();
  return result;
}

const paths = {
  signOut: await after(at => at.layer.visitor.signOut()),
  another: await after(at => ((at.session.subject = TWO), at.layer.visitor.check())),
  // Another tab says someone else signed in, and the gateway does not answer: held as unknown.
  unknown: await after(at => {
    at.session.silent = true;
    const channel = new BroadcastChannel(`${at.keepAs}:visitor`);
    channel.postMessage({ kind: 'signed-in', subject: TWO });
    setTimeout(() => channel.close(), 10);
  }),
  refused: await after(at => ((at.session.refuse = true), at.layer.run({ action: 'account.send', args: { name: 'x' } }))),
  gone: await after(at => ((at.session.signedIn = false), at.layer.visitor.check())),
  otherTab: await after(at => {
    at.session.signedIn = false;
    const channel = new BroadcastChannel(`${at.keepAs}:visitor`);
    channel.postMessage({ kind: 'signed-out' });
    setTimeout(() => channel.close(), 10);
  }),
  backCache: await after(at => {
    at.session.silent = true;
    window.dispatchEvent(Object.assign(new window.Event('pageshow'), { persisted: true }));
  }),
};

// Clearing by an action, to what the slice starts with, is taken.
const cleared = await signedIn();
const clearedStatus = (await cleared.layer.run({ action: 'account.clear', args: {} })).status;
const clearedName = stateAt(cleared.layer.state.get(), 'account.name');
// A refused write of the outer slice keeps the outer one's value and takes the inner one's new value.
cleared.write('cart', { note: 'fine', mine: { item: OLD } });
cleared.write('cart', { note: '', mine: { item: 'newer' } });
cleared.write('cart', { note: 'fine', mine: { item: 'newer' } });
cleared.layer.state.set(withStateAt(cleared.layer.state.get(), 'cart', { note: undefined, mine: { item: 'newest' } }));
const outer = stateAt(cleared.layer.state.get(), 'cart');
cleared.layer.close();

// A refused field's message goes when the visitor does.
const marked = await signedIn();
document.body.innerHTML = '<form><input name="name"><button></button></form>';
const input = document.querySelector('input') as HTMLInputElement;
input.value = OLD;
await marked.layer.run({ action: 'account.short', args: {}, origin: document.querySelector('button') as unknown as Element, messageFor: () => 'Too short.' });
const shown = input.validationMessage;
await marked.layer.visitor.signOut();
const message = { shown, after: input.validationMessage };
marked.layer.close();

console.log(JSON.stringify({ paths, clearedStatus, clearedName, outer, message }));
process.exit(0);
