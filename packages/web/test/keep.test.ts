import { afterEach, describe, expect, test } from 'bun:test';
import type { StateSlice } from '@inregister/definition';
import { createKeeper, insideOf, keepAndShare, readKept } from '../src/contract/keep.ts';
import { createStore, initialState } from '../src/contract/store.ts';
import type { ContractState } from '../src/contract/store.ts';

/** A browser's storage, kept in memory for the test. */
class MemoryStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
}

const shape = { type: 'object', properties: { chosen: { type: 'string' } }, required: ['chosen'] } as const;
const SLICES: Readonly<Record<string, StateSlice>> = {
  picker: { purpose: 'Kept in the tab, shared with other tabs.', shape, initial: { chosen: 'a' }, keep: 'tab', shareAcrossTabs: true },
  remembered: { purpose: 'Kept in the browser.', shape, initial: { chosen: 'x' }, keep: 'browser' },
  passing: { purpose: 'Kept as long as the page.', shape, initial: { chosen: 'p' } },
};

const globals = globalThis as { sessionStorage?: unknown; localStorage?: unknown };
let session = new MemoryStorage();
let local = new MemoryStorage();
const stops: (() => void)[] = [];

function freshStorage(): void {
  session = new MemoryStorage();
  local = new MemoryStorage();
  globals.sessionStorage = session;
  globals.localStorage = local;
}

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
});

describe('keeping shared state, as each slice asks', () => {
  test('a kept slice is written when it changes, and read back next time', () => {
    freshStorage();
    const store = createStore(readKept(SLICES, initialState(SLICES), 'test'));
    stops.push(keepAndShare(SLICES, store, 'test'));
    store.set({ ...store.get(), picker: { chosen: 'b' }, remembered: { chosen: 'y' }, passing: { chosen: 'q' } });
    expect(session.getItem('test:picker')).toBe('{"chosen":"b"}');
    expect(local.getItem('test:remembered')).toBe('{"chosen":"y"}');
    expect(session.getItem('test:passing')).toBeNull();
    expect(local.getItem('test:passing')).toBeNull();
    // The next visit starts from what was kept, and from the starting value for what was not.
    expect(readKept(SLICES, initialState(SLICES), 'test')).toEqual({ picker: { chosen: 'b' }, remembered: { chosen: 'y' }, passing: { chosen: 'p' } });
  });

  test('a kept value that no longer fits its shape is not used', () => {
    freshStorage();
    session.setItem('test:picker', '{"chosen":4}');
    local.setItem('test:remembered', 'not json');
    expect(readKept(SLICES, initialState(SLICES), 'test')).toEqual(initialState(SLICES));
  });
});

describe('sharing shared state across tabs', () => {
  test('a change in one tab reaches another, and a value that does not fit is left out', async () => {
    freshStorage();
    // Two tabs of the same site.
    const first = createStore(initialState(SLICES));
    const second = createStore(initialState(SLICES));
    stops.push(keepAndShare(SLICES, first, 'share-test'), keepAndShare(SLICES, second, 'share-test'));

    first.set({ ...first.get(), picker: { chosen: 'b' }, remembered: { chosen: 'z' } });
    await new Promise(resolve => setTimeout(resolve, 50));
    // Only the slice marked shareAcrossTabs travels.
    expect(second.get()).toEqual({ picker: { chosen: 'b' }, remembered: { chosen: 'x' }, passing: { chosen: 'p' } });

    // A message from anywhere is checked before it is used.
    const stranger = new BroadcastChannel('share-test:state');
    stranger.postMessage({ name: 'picker', value: { chosen: 99 } });
    await new Promise(resolve => setTimeout(resolve, 50));
    stranger.close();
    expect(second.get()['picker']).toEqual({ chosen: 'b' });
  });
});

describe('a kept slice with another slice named inside it', () => {
  const one = (more: Partial<StateSlice>): StateSlice => ({ purpose: 'x', shape: { type: 'object', properties: { n: { type: 'number' } } }, initial: { n: 0 }, keep: 'tab', ...more }) as StateSlice;
  const NESTED: Readonly<Record<string, StateSlice>> = { cart: one({ shareAcrossTabs: true }), 'cart.extra': one({}) };
  /** As the layer keeps them: told which paths are another slice's. */
  const keep = (slices: Readonly<Record<string, StateSlice>>, store: ReturnType<typeof createStore<ContractState>>, prefix: string): void => {
    const keeper = createKeeper(store, prefix, undefined, undefined, insideOf(slices));
    keeper.add(slices);
    stops.push(() => keeper.close());
  };
  const held = { cart: { n: 1, extra: { n: 2 } } };

  test('is written without it, and both read back', () => {
    freshStorage();
    const store = createStore(initialState(NESTED));
    keep(NESTED, store, 'nested');
    store.set(held);
    expect(session.getItem('nested:cart')).toBe('{"n":1}');
    expect(session.getItem('nested:cart.extra')).toBe('{"n":2}');
    expect(readKept(NESTED, initialState(NESTED), 'nested', insideOf(NESTED))).toEqual(held);
  });

  test('a copy written before, with the inner one in it, reads back too', () => {
    freshStorage();
    session.setItem('nested:cart', '{"n":1,"extra":{"n":9}}');
    session.setItem('nested:cart.extra', '{"n":2}');
    expect(readKept(NESTED, initialState(NESTED), 'nested', insideOf(NESTED))).toEqual(held);
  });

  test('where the outer shape has a place for it, the outer copy still holds it', () => {
    freshStorage();
    const declared: Readonly<Record<string, StateSlice>> = {
      cart: one({ shape: { type: 'object', properties: { n: { type: 'number' }, extra: { type: 'object', properties: { n: { type: 'number' } } } } } as StateSlice['shape'] }),
      'cart.extra': one({ keep: 'page' }),
    };
    const store = createStore(initialState(declared));
    keep(declared, store, 'declared');
    store.set(held);
    expect(readKept(declared, initialState(declared), 'declared', insideOf(declared))).toEqual(held);
  });
});

describe('a tab that holds a slice as public', () => {
  test('leaves out what another tab says is a visitor’s', async () => {
    freshStorage();
    const store = createStore(initialState(SLICES));
    stops.push(keepAndShare(SLICES, store, 'who-test'));
    const stranger = new BroadcastChannel('who-test:state');
    stranger.postMessage({ name: 'picker', value: { chosen: 'theirs' }, who: 'ana' });
    stranger.postMessage({ name: 'picker', fields: { chosen: 'theirs too' }, who: 'ana' });
    await new Promise(resolve => setTimeout(resolve, 50));
    stranger.close();
    expect(store.get()).toEqual(initialState(SLICES));
    expect(session.getItem('who-test:picker')).toBeNull();
  });
});
