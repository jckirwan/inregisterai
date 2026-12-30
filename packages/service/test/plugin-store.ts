/**
 * A tiny store module, for the tests: it wraps the memory stores, one of each for each address it is given.
 * A real module would open a connection to its database here instead.
 */
import { MemoryAuthStore, MemoryStore } from '../src/store.ts';
import type { AuthStore, Store } from '../src/store.ts';
import { MemorySealedStore } from '../src/sealed.ts';
import type { SealedStore } from '../src/sealed.ts';

const stores = new Map<string, MemoryStore>();
const authStores = new Map<string, MemoryAuthStore>();
const sealedStores = new Map<string, MemorySealedStore>();

/** Every address the module was asked to open, in order. */
export const asked: string[] = [];

export async function openStore(url: string): Promise<Store> {
  asked.push(url);
  const store = stores.get(url) ?? new MemoryStore();
  stores.set(url, store);
  return store;
}

export async function openAuthStore(url: string): Promise<AuthStore> {
  const store = authStores.get(url) ?? new MemoryAuthStore();
  authStores.set(url, store);
  return store;
}

export async function openSealedStore(url: string): Promise<SealedStore> {
  const store = sealedStores.get(url) ?? new MemorySealedStore();
  sealedStores.set(url, store);
  return store;
}
