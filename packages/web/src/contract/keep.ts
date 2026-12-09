import type { StateSlice } from '@inregister/definition';
import { validate } from '@inregister/definition/schema';
import type { ContractState, Store } from './store.ts';

/**
 * Keeping and sharing shared state, as each slice in `contract/state.json` asks.
 *
 * A slice says how long it is kept (`keep`) and whether other tabs of the same site see its changes (`shareAcrossTabs`).
 * The definition says it once, and every target honours it. No page or action has code for it.
 * Anything read back, from storage or from another tab, is checked against the slice's shape first. What does not fit
 * is left out, with a warning, so a stale or tampered value can never reach a page.
 */

/** Where a kind of keep is stored in a browser. `page` is not stored. */
function storageFor(keep: StateSlice['keep']): Storage | undefined {
  try {
    if (keep === 'tab') return globalThis.sessionStorage;
    if (keep === 'browser') return globalThis.localStorage;
  } catch {
    // Storage can be switched off. Then the value lives as long as the page.
  }
  return undefined;
}

function fits(slice: StateSlice, value: unknown): boolean {
  return validate(value, slice.shape, 'state').length === 0;
}

/** The starting state, with each kept slice read back from storage when what is there still fits its shape. */
export function readKept(slices: Readonly<Record<string, StateSlice>>, starting: ContractState, prefix: string): ContractState {
  const state: Record<string, unknown> = { ...starting };
  for (const [name, slice] of Object.entries(slices)) {
    const storage = storageFor(slice.keep);
    const raw = storage?.getItem(`${prefix}:${name}`);
    if (raw === undefined || raw === null) continue;
    try {
      const value: unknown = JSON.parse(raw);
      if (fits(slice, value)) state[name] = value;
      else console.warn(`InRegisterAi: the kept value of the shared state "${name}" no longer fits its shape. The starting value is used.`);
    } catch {
      console.warn(`InRegisterAi: the kept value of the shared state "${name}" could not be read. The starting value is used.`);
    }
  }
  return state;
}

/** A message one tab sends the others: the new value of one slice. */
interface Shared {
  readonly name: string;
  readonly value: unknown;
}

function isShared(data: unknown): data is Shared {
  return typeof data === 'object' && data !== null && typeof (data as { name?: unknown }).name === 'string' && 'value' in data;
}

/**
 * Writes each kept slice when it changes, and keeps slices marked `shareAcrossTabs` the same in every open tab.
 * Returns a function that stops it.
 */
export function keepAndShare(slices: Readonly<Record<string, StateSlice>>, store: Store<ContractState>, prefix: string): () => void {
  const shared = Object.entries(slices).filter(([, slice]) => slice.shareAcrossTabs === true);
  const channel = shared.length > 0 && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(`${prefix}:state`) : undefined;
  let fromOtherTab = false;
  let before = store.get();

  const stop = store.subscribe(next => {
    for (const [name, slice] of Object.entries(slices)) {
      if (Object.is(before[name], next[name])) continue;
      storageFor(slice.keep)?.setItem(`${prefix}:${name}`, JSON.stringify(next[name]));
      // A change that came from another tab is not sent back.
      if (slice.shareAcrossTabs === true && !fromOtherTab) channel?.postMessage({ name, value: next[name] } satisfies Shared);
    }
    before = next;
  });

  if (channel !== undefined) {
    channel.onmessage = (event: MessageEvent<unknown>) => {
      const data = event.data;
      if (!isShared(data)) return;
      const slice = slices[data.name];
      if (slice?.shareAcrossTabs !== true) return;
      if (!fits(slice, data.value)) {
        console.warn(`InRegisterAi: another tab sent a value for the shared state "${data.name}" that does not fit its shape. It was left out.`);
        return;
      }
      fromOtherTab = true;
      try {
        store.set({ ...store.get(), [data.name]: data.value });
      } finally {
        fromOtherTab = false;
      }
    };
  }

  return () => {
    stop();
    channel?.close();
  };
}
