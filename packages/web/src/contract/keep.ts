import { ownValue, setOwn } from '../own.ts';
import type { StateSlice } from '@inregister/definition';
import { validate } from '@inregister/definition/schema';
import { stateAt, withStateAt } from './store.ts';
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

/** The paths under a slice that are another slice's to keep, named inside it (0092). */
export type Inside = (name: string) => readonly string[];
const nothing: Inside = () => [];

/** Whether a shape has a place for what is at `path` in its value. */
function hasPlace(shape: StateSlice['shape'] | undefined, path: string): boolean {
  let at = shape;
  for (const part of path.split('.')) at = ownValue(at?.properties, part) ?? at?.values;
  return at !== undefined;
}

/**
 * A slice named inside another is kept and shared as itself. It is left out of the outer one when it is the visitor's and
 * the outer one is not, and when the outer shape has no place for it, or the outer copy could never be read back.
 */
export const insideOf =
  (slices: Readonly<Record<string, StateSlice>>): Inside =>
  name => {
    const outer = slices[name];
    return Object.keys(slices)
      .filter(other => other.startsWith(`${name}.`))
      .flatMap(other => {
        const path = other.slice(name.length + 1);
        return (outer?.visitor !== true && slices[other]?.visitor === true) || !hasPlace(outer?.shape, path) ? [path] : [];
      });
  };

/** `value` without what is at `path` in it. */
function without(value: unknown, path: string): unknown {
  const [head = '', ...rest] = path.split('.');
  if (!isRecord(value) || !Object.hasOwn(value, head)) return value;
  if (rest.length > 0) return { ...value, [head]: without(value[head], rest.join('.')) };
  const { [head]: _left, ...others } = value;
  return others;
}

/** `value` as it is written or sent for the slice around others: theirs is left out of it. */
const apart = (value: unknown, paths: readonly string[]): unknown => paths.reduce(without, value);

/** `value` read back or heard, with what was left out of it put back as it is here. */
function beside(value: unknown, here: unknown, paths: readonly string[]): unknown {
  return paths.reduce((next, path) => {
    const own = isRecord(here) ? stateAt(here as ContractState, path) : undefined;
    return own === undefined || !isRecord(next) ? next : withStateAt(next as ContractState, path, own);
  }, value);
}

/** Does a value held as this slice still fit it? What `inside` names is another slice's to say. */
export const stillFits = (slice: StateSlice, value: unknown, inside: readonly string[] = []): boolean => fits(slice, apart(value, inside));

/** The starting state, with each kept slice read back from storage when what is there still fits its shape. */
export function readKept(slices: Readonly<Record<string, StateSlice>>, starting: ContractState, prefix: string, inside: Inside = nothing): ContractState {
  let state: ContractState = starting;
  for (const [name, slice] of Object.entries(slices)) {
    const storage = storageFor(slice.keep);
    const raw = storage?.getItem(`${prefix}:${name}`);
    if (raw === undefined || raw === null) continue;
    try {
      // What was stored earlier may hold theirs, written before their slice was marked: it is left there.
      const theirs = inside(name);
      const value = apart(JSON.parse(raw) as unknown, theirs);
      if (fits(slice, value)) state = withStateAt(state, name, beside(value, stateAt(state, name), theirs));
      else console.warn(`InRegisterAi: the kept value of the shared state "${name}" no longer fits its shape. The starting value is used.`);
    } catch {
      console.warn(`InRegisterAi: the kept value of the shared state "${name}" could not be read. The starting value is used.`);
    }
  }
  return state;
}

/**
 * A message one tab sends the others. `fields` carries only the fields of a slice that changed, so two tabs that
 * change different fields do not undo each other. `value` is the whole slice, as older tabs send it.
 */
interface Shared {
  readonly name: string;
  readonly value?: unknown;
  readonly fields?: Readonly<Record<string, unknown>>;
  /** For a visitor's slice: the subject of the visitor it is of. A tab with another, or none, ignores it. */
  readonly who?: string;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isShared(data: unknown): data is Shared {
  if (!isRecord(data) || typeof data['name'] !== 'string') return false;
  return 'value' in data || isRecord(data['fields']);
}

/** What to send for a slice that changed: only the fields that differ, when both values are records with the same fields. */
function changes(name: string, was: unknown, now: unknown): Shared {
  if (!isRecord(was) || !isRecord(now)) return { name, value: now };
  const keys = Object.keys(now);
  if (Object.keys(was).some(key => !Object.hasOwn(now, key))) return { name, value: now };
  return { name, fields: Object.fromEntries(keys.filter(key => !Object.is(ownValue(was, key), ownValue(now, key))).map(key => [key, ownValue(now, key)])) };
}

/** Keeps and shares slices as they join. See `createKeeper`. */
export interface Keeper {
  /** Starts keeping and sharing these slices. A slice already added is left as it is. */
  add(slices: Readonly<Record<string, StateSlice>>): void;
  /** Stops keeping and sharing these. Added again, they are taken as declared then. */
  remove(names: readonly string[]): void;
  /** Stops keeping and sharing. */
  close(): void;
}

/**
 * Writes each kept slice when it changes, and keeps slices marked `shareAcrossTabs` the same in every open tab.
 * Slices are added as their owners activate. A write that storage refuses (it may be full) is said once on the console,
 * and the rest carry on.
 */
export function createKeeper(store: Store<ContractState>, prefix: string, mayKeep: (name: string) => boolean = () => true, tag: (name: string) => string | undefined | null = () => null, inside: Inside = nothing): Keeper {
  const slices: Record<string, StateSlice> = {};
  let channel: BroadcastChannel | undefined;
  let fromOtherTab = false;
  let before = store.get();
  let said = false;

  const stop = store.subscribe(next => {
    for (const [name, slice] of Object.entries(slices)) {
      // Not this page's to write: a visitor's slice whose storage says it is someone else's, or no one's (0075).
      if (Object.is(stateAt(before, name), stateAt(next, name)) || !mayKeep(name)) continue;
      const theirs = inside(name);
      const was = apart(stateAt(before, name), theirs);
      const now = apart(stateAt(next, name), theirs);
      // Only theirs changed, which is not this slice's to say.
      if (theirs.length > 0 && JSON.stringify(was) === JSON.stringify(now)) continue;
      try {
        storageFor(slice.keep)?.setItem(`${prefix}:${name}`, JSON.stringify(now));
      } catch {
        if (!said) console.warn(`InRegisterAi: the shared state "${name}" could not be kept, because storage refused it. It stays in this page.`);
        said = true;
      }
      // A change that came from another tab is not sent back.
      if (slice.shareAcrossTabs !== true || fromOtherTab) continue;
      const who = tag(name);
      // A visitor's slice with no one to name is not sent: a reset at sign-out is no one else's business.
      if (who !== undefined) channel?.postMessage(who === null ? changes(name, was, now) : { ...changes(name, was, now), who });
    }
    before = next;
  });

  const listen = (): void => {
    if (channel !== undefined || typeof BroadcastChannel === 'undefined') return;
    channel = new BroadcastChannel(`${prefix}:state`);
    channel.onmessage = (event: MessageEvent<unknown>) => {
      const data = event.data;
      if (!isShared(data)) return;
      const slice = Object.hasOwn(slices, data.name) ? slices[data.name] : undefined;
      if (slice?.shareAcrossTabs !== true) return;
      const mine = tag(data.name);
      if (mine !== null && (mine === undefined || data.who !== mine)) return;
      // Named as a visitor's by a tab that holds it so: never taken where it is public.
      if (mine === null && data.who !== undefined) return;
      const theirs = inside(data.name);
      const here = stateAt(store.get(), data.name);
      const current = apart(here, theirs);
      // Fields are laid over the slice as it is here. A whole slice from an older tab replaces it.
      const heard = data.fields !== undefined && isRecord(current) ? { ...current, ...data.fields } : data.value;
      if (data.fields !== undefined && !isRecord(current)) return;
      const shared = apart(heard, theirs);
      if (!fits(slice, shared)) {
        console.warn(`InRegisterAi: another tab sent a value for the shared state "${data.name}" that does not fit its shape. It was left out.`);
        return;
      }
      const value = beside(shared, here, theirs);
      fromOtherTab = true;
      try {
        store.set(withStateAt(store.get(), data.name, value));
      } finally {
        fromOtherTab = false;
      }
    };
  };

  return {
    add(added) {
      for (const [name, slice] of Object.entries(added)) {
        if (!Object.hasOwn(slices, name)) setOwn(slices, name, slice);
      }
      // The state a slice joined with is the one to compare its next change with.
      before = store.get();
      if (Object.values(slices).some(slice => slice.shareAcrossTabs === true)) listen();
    },
    remove(names) {
      for (const name of names) delete slices[name];
    },
    close() {
      stop();
      channel?.close();
    },
  };
}

/**
 * Takes these slices out of storage, in this tab's session storage and the browser's local storage alike (0060: sign-out).
 * A slice that activates later then starts from its starting value, never from what a visitor left.
 */
export function forgetKept(names: readonly string[], prefix: string, areas: readonly ('tab' | 'browser')[] = ['tab', 'browser']): void {
  for (const keep of areas) {
    const storage = storageFor(keep);
    for (const name of names) {
      try {
        storage?.removeItem(`${prefix}:${name}`);
      } catch {
        // Storage that is switched off holds nothing to take out.
      }
    }
  }
}

/** Keeps and shares a fixed set of slices. Returns a function that stops it. */
export function keepAndShare(slices: Readonly<Record<string, StateSlice>>, store: Store<ContractState>, prefix: string): () => void {
  const keeper = createKeeper(store, prefix);
  keeper.add(slices);
  return () => keeper.close();
}
