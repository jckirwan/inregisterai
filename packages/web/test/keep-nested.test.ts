/** A visitor's slice named inside another is never written or sent with the one around it (0075, 0092). */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { createKeeper, readKept } from '../src/contract/keep.ts';
import { createStore, stateAt, withStateAt } from '../src/contract/store.ts';
import type { ContractState } from '../src/contract/store.ts';

const held = new Map<string, string>();
const before = globalThis.localStorage;
beforeAll(() => void Reflect.set(globalThis, 'localStorage', { getItem: (key: string) => held.get(key) ?? null, setItem: (key: string, value: string) => void held.set(key, value), removeItem: (key: string) => void held.delete(key) }));
afterAll(() => void Reflect.set(globalThis, 'localStorage', before));

const cart = { purpose: '.', keep: 'browser', shareAcrossTabs: true, shape: { type: 'object', properties: { items: { type: 'integer' } }, required: ['items'] }, initial: { items: 0 } } as never;
const inside = (name: string): readonly string[] => (name === 'cart' ? ['draft'] : []);

test('the slice around it is kept and sent without it, and reading it back leaves it as it was', async () => {
  const heard: unknown[] = [];
  const channel = new BroadcastChannel('nested:state');
  channel.onmessage = event => void heard.push(event.data);
  const store = createStore<ContractState>({ cart: { items: 0, draft: { note: '' } } });
  const keeper = createKeeper(store, 'nested', undefined, undefined, inside);
  keeper.add({ cart });
  store.set(withStateAt(store.get(), 'cart.draft', { note: 'private' }));
  store.set(withStateAt(store.get(), 'cart.items', 2));
  await new Promise(done => setTimeout(done, 30));
  expect(held.get('nested:cart')).toBe('{"items":2}');
  expect(JSON.stringify(heard)).not.toContain('private');
  expect(heard).toHaveLength(1);
  const read = readKept({ cart }, { cart: { items: 0, draft: { note: 'mine' } } }, 'nested', inside);
  expect(stateAt(read, 'cart.items')).toBe(2);
  expect(stateAt(read, 'cart.draft.note')).toBe('mine');
  // What another tab sends lands beside it.
  channel.postMessage({ name: 'cart', fields: { items: 5 } });
  await new Promise(done => setTimeout(done, 30));
  expect(stateAt(store.get(), 'cart.items')).toBe(5);
  expect(stateAt(store.get(), 'cart.draft.note')).toBe('private');
  channel.close();
  keeper.close();
});
