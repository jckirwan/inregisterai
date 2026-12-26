/**
 * `must` on a slice (0125): judged on every write, and on a value read back from storage, another tab or the address. In a
 * fake DOM (happy-dom). Run by `constraints.test.ts`. Prints one JSON line.
 */
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/list?from=1&q=abc' });
for (const name of ['window', 'document', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'Event', 'sessionStorage', 'localStorage'] as const) Reflect.set(globalThis, name, name === 'window' ? window : Reflect.get(window, name));
const warned: string[] = [];
console.warn = (...words: unknown[]) => void warned.push(words.map(String).join(' '));

const { createContractLayer } = await import('../../src/contract/layer.ts');
const { stateAt } = await import('../../src/contract/store.ts');
const { stateForAddress } = await import('../../src/contract/address-bar.ts');

const constraints = { 'cart.from-five': { rule: 'at-least', min: 5 }, 'list.few': { rule: 'max-length', length: 2 } };
const state = {
  cart: { purpose: 'x', shape: { type: 'object', properties: { count: { type: 'number' }, note: { type: 'string' } } }, initial: { count: 5, note: '' }, keep: 'tab', shareAcrossTabs: true, must: { count: ['cart.from-five'] } },
  list: { purpose: 'x', shape: { type: 'object', properties: { query: { type: 'string' } } }, initial: { query: '' }, address: { query: 'q' }, must: { query: ['list.few'] } },
} as const;

// What a visitor kept earlier no longer meets the rule.
window.sessionStorage.setItem('inregister:cart', JSON.stringify({ count: 1, note: 'kept' }));

const reports: string[] = [];
const layer = createContractLayer({
  client: { call: () => Promise.resolve({ count: 2, note: 'from the call' }) } as never,
  state: state as never,
  constraints,
  actions: {
    'cart.put': { purpose: 'x', takes: { type: 'object', properties: { count: { type: 'number' }, note: { type: 'string' } } }, sets: { 'cart.note': { $bind: 'args.note' }, 'cart.count': { $bind: 'args.count' } } },
    'cart.load': { purpose: 'x', call: 'cart.get', sets: { 'cart.note': { $bind: 'result.note' }, 'cart.count': { $bind: 'result.count' } } },
  } as never,
  calls: { 'cart.get': { returns: { type: 'object', properties: { count: { type: 'number' }, note: { type: 'string' } } } } } as never,
});
layer.onReport(report => report.kind === 'refused' && reports.push(report.what));
const cart = (): unknown => stateAt(layer.state.get(), 'cart');

const joined = cart();
const addressed = stateAt(layer.state.get(), 'list');
layer.enter('list');

document.body.innerHTML = '<form><input name="count" value="3"><button></button></form>';
const origin = document.querySelector('button') as unknown as Element;
const outcome = await layer.run({ action: 'cart.put', args: { count: 3, note: 'both or neither' }, origin, messageFor: () => 'Five or more.' });
const refused = { status: outcome.status, field: (outcome as { field?: string }).field, reason: (outcome as { reason?: string }).reason, after: cart(), shown: (document.querySelector('input') as HTMLInputElement).validationMessage };

await layer.run({ action: 'cart.put', args: { count: 7, note: 'fits' } });
const set = cart();
const loaded = { status: (await layer.run({ action: 'cart.load', args: {} })).status, after: cart() };

// A write that reaches the store by any other way keeps the old value and is reported.
layer.state.set({ ...layer.state.get(), cart: { count: 0, note: 'straight in' } });
const written = cart();

// Another tab sends one that does not fit.
const other = new BroadcastChannel('inregister:state');
other.postMessage({ name: 'cart', value: { count: 1, note: 'from a tab' } });
await new Promise(done => setTimeout(done, 50));
const tabbed = cart();
other.close();

const server = stateForAddress({ contract: { state: state as never, constraints } }, ['list'], '?q=abc');
const serverFits = stateForAddress({ contract: { state: state as never, constraints } }, ['list'], '?q=ab');

layer.close();
console.log(JSON.stringify({ joined, addressed, refused, set, loaded, written, tabbed, server: stateAt(server, 'list'), serverFits: stateAt(serverFits, 'list'), reported: reports.length > 0 }));
process.exit(0);
