import { afterEach, describe, expect, test } from 'bun:test';
import type { StateSlice } from '@inregister/definition';
import { keepAndShare, readKept } from '../src/contract/keep.ts';
import { createStore, initialState } from '../src/contract/store.ts';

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
