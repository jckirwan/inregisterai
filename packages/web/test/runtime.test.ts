import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { ownerFromFile } from '@inregister/definition';
import type { StateSlice } from '@inregister/definition';
import { createContractLayer } from '../src/contract/layer.ts';
import { keepAndShare } from '../src/contract/keep.ts';
import { applySets, createStore, initialState, withStateAt } from '../src/contract/store.ts';

const wait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

describe('setting a value that is already there', () => {
  test('gives back the same state, so nothing is told', () => {
    const slices = { session: { purpose: 'x', shape: { chosenPlan: 'string' }, initial: { chosenPlan: 'pro' } } } as unknown as Record<string, StateSlice>;
    const start = initialState(slices);
    expect(withStateAt(start, 'session.chosenPlan', 'pro')).toBe(start);
    expect(applySets(start, { 'session.chosenPlan': 'pro' }, { args: {} })).toBe(start);
    const store = createStore(start);
    let calls = 0;
    store.subscribe(() => (calls += 1));
    store.set(applySets(store.get(), { 'session.chosenPlan': 'pro' }, { args: {} }));
    expect(calls).toBe(0);
    store.set(applySets(store.get(), { 'session.chosenPlan': 'team' }, { args: {} }));
    expect(calls).toBe(1);
  });

  test('a missing key is still created, even when the value is undefined', () => {
    const next = withStateAt({ a: {} }, 'a.b', undefined);
    expect('b' in (next['a'] as object)).toBe(true);
  });
});

describe('two quick calls of one action', () => {
  test('the answer of the latest call stays, even when an older call finishes last', async () => {
    const waiting: ((value: unknown) => void)[] = [];
    const client = { call: () => new Promise<unknown>(resolve => waiting.push(resolve)) };
    const layer = createContractLayer({
      client: client as never,
      state: { session: { purpose: 'x', shape: { plan: 'string' }, initial: { plan: '' } } } as unknown as Record<string, StateSlice>,
      actions: { choose: { purpose: 'x', call: 'plans.pick', sets: { 'session.plan': { $bind: 'result.plan' } } } } as never,
      calls: { 'plans.pick': { purpose: 'x' } } as never,
    });
    const origin = document_stub();
    const first = layer.run({ action: 'choose', args: {}, origin });
    const second = layer.run({ action: 'choose', args: {}, origin });
    waiting[1]?.({ plan: 'new' });
    await second;
    waiting[0]?.({ plan: 'old' });
    await first;
    expect(layer.state.get()['session']).toEqual({ plan: 'new' });
    layer.close();
  });
});

describe('an action that sets state from its arguments (#137)', () => {
  // Both spellings a writer meets: the shorthand a page uses, and the long form.
  for (const [spelling, value] of [['"@args.id"', '@args.id'], ['{ "$bind": "args.id" }', { $bind: 'args.id' }]] as const) {
    test(`${spelling} stores the argument's value, not the text`, async () => {
      const owner = ownerFromFile('view', 'state/view.json', {
        purpose: 'x',
        slices: { view: { purpose: 'x', shape: { item: 'string' }, initial: { item: '' } } },
        actions: { 'view.open': { purpose: 'x', takes: { id: 'string' }, sets: { 'view.item': value } } },
      });
      const layer = createContractLayer({ state: owner.slices, actions: owner.actions });
      const outcome = await layer.run({ action: 'view.open', args: { id: 'x' } });
      expect(outcome.status).toBe('done');
      expect(layer.state.get()['view']).toEqual({ item: 'x' });
      layer.close();
    });
  }
});

function document_stub(): Element {
  const body = { querySelectorAll: () => [] };
  return { closest: () => null, ownerDocument: { body } } as unknown as Element;
}

/** A browser's storage, kept in memory for the test. */
class MemoryStorage {
  readonly items = new Map<string, string>();
  refuse = false;
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.refuse) throw new Error('full');
    this.items.set(key, value);
  }
}

const globals = globalThis as { sessionStorage?: unknown };
const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  delete globals.sessionStorage;
});

const SLICES = {
  two: { purpose: 'x', shape: { a: 'string', b: 'string' }, initial: { a: '', b: '' }, keep: 'tab', shareAcrossTabs: true },
  other: { purpose: 'x', shape: { n: 'string' }, initial: { n: '' }, keep: 'tab' },
} as unknown as Record<string, StateSlice>;

describe('sharing across tabs, field by field', () => {
  test('two tabs that change different fields of one slice both keep both changes', async () => {
    const first = createStore(initialState(SLICES));
    const second = createStore(initialState(SLICES));
    stops.push(keepAndShare(SLICES, first, 'fields'), keepAndShare(SLICES, second, 'fields'));
    first.set({ ...first.get(), two: { a: '1', b: '' } });
    second.set({ ...second.get(), two: { a: '', b: '2' } });
    await wait(50);
    expect(first.get()['two']).toEqual({ a: '1', b: '2' });
    expect(second.get()['two']).toEqual({ a: '1', b: '2' });
  });

  test('an older tab that sends a whole slice still works', async () => {
    const tab = createStore(initialState(SLICES));
    stops.push(keepAndShare(SLICES, tab, 'old'));
    const old = new BroadcastChannel('old:state');
    old.postMessage({ name: 'two', value: { a: 'x', b: 'y' } });
    await wait(50);
    old.close();
    expect(tab.get()['two']).toEqual({ a: 'x', b: 'y' });
  });

  test('a write that storage refuses is said once, and later slices are still written', () => {
    const storage = new MemoryStorage();
    globals.sessionStorage = storage;
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined);
    const store = createStore(initialState(SLICES));
    stops.push(keepAndShare(SLICES, store, 'full'));
    storage.refuse = true;
    store.set({ ...store.get(), two: { a: '1', b: '' }, other: { n: 'z' } });
    store.set({ ...store.get(), two: { a: '2', b: '' } });
    storage.refuse = false;
    store.set({ ...store.get(), other: { n: 'ok' } });
    expect(storage.items.get('full:other')).toBe('{"n":"ok"}');
    expect(warn.mock.calls.length).toBe(1);
    warn.mockRestore();
  });
});
