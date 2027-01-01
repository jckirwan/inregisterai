import { ownValue } from '../own.ts';
import type { StateSlice } from '@inregister/definition';

/** Shared state, one entry per name in `contract/state.json`. */
export type ContractState = Readonly<Record<string, unknown>>;

/** A tiny store: read, replace, and hear about changes. */
export interface Store<T> {
  get(): T;
  set(next: T): void;
  /** Returns a function that stops the listening. */
  subscribe(listener: (state: T) => void): () => void;
}

export function createStore<T>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<(state: T) => void>();
  return {
    get: () => state,
    set(next) {
      if (Object.is(next, state)) return;
      state = next;
      for (const listener of listeners) listener(state);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * The starting shared state the contract describes. A slice named `cart.draft` sits inside `cart`, as its field
 * `draft`, so a path such as `state.cart.draft.title` reads the same way everywhere. The check keeps the two apart.
 */
export function initialState(slices: Readonly<Record<string, StateSlice>>): ContractState {
  let state: ContractState = {};
  for (const name of Object.keys(slices).sort((a, b) => a.length - b.length)) state = withStateAt(state, name, ownValue(slices, name)?.initial);
  return state;
}

function asRecord(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Readonly<Record<string, unknown>>) : {};
}

function withValueAt(from: unknown, keys: readonly string[], value: unknown): unknown {
  const [key, ...rest] = keys;
  if (key === undefined) return value;
  const record = asRecord(from);
  const inner = withValueAt(ownValue(record, key), rest, value);
  // A value equal to the one already there changes nothing, so nothing is told, kept or sent to other tabs.
  if (Object.is(inner, record[key]) && Object.hasOwn(record, key) && record === from) return from;
  return { ...record, [key]: inner };
}

/** Shared state with one dotted path such as `session.chosenPlan` set to a new value. The state handed in is not changed. */
export function withStateAt(state: ContractState, path: string, value: unknown): ContractState {
  return asRecord(withValueAt(state, path.split('.'), value));
}

/** Shared state with nothing at a dotted path. What is around it stays. */
export function withoutStateAt(state: ContractState, path: string): ContractState {
  const at = path.lastIndexOf('.');
  const [around, key] = at < 0 ? ['', path] : [path.slice(0, at), path.slice(at + 1)];
  const { [key]: _gone, ...rest } = asRecord(around === '' ? state : stateAt(state, around));
  return around === '' ? rest : withStateAt(state, around, rest);
}

/** What an action's `sets` can bind to: what the action was given, and what its call gave back. */
export interface SetSources {
  readonly args: Readonly<Record<string, unknown>>;
  readonly result?: unknown;
}

/**
 * Carries out an action's `sets` from the definition: each state path gets a literal,
 * `args.<name>` or `result.<path>`. Returns the new shared state.
 */
export function applySets(state: ContractState, sets: Readonly<Record<string, unknown>> | undefined, sources: SetSources): ContractState {
  let next = state;
  for (const [path, value] of Object.entries(sets ?? {})) {
    next = withStateAt(next, path, edited(stateAt(next, path), value, sources) ?? resolved(value, sources));
  }
  return next;
}

/** Every place an action writes, by each of `before`, `sets` and `failed` (0211). One path may come more than once. */
export function writesOf(action: { readonly sets?: Readonly<Record<string, unknown>>; readonly before?: Readonly<Record<string, unknown>>; readonly failed?: Readonly<Record<string, unknown>> }): [path: string, value: unknown][] {
  return [...Object.entries(action.before ?? {}), ...Object.entries(action.sets ?? {}), ...Object.entries(action.failed ?? {})];
}

/** The paths of `writesOf`. */
export const writtenPaths = (action: Parameters<typeof writesOf>[0]): string[] => writesOf(action).map(([path]) => path);

/** Whether a value written in `sets` edits one item of a list, so it is safe to make whatever has happened since. */
export const isListEdit = (value: unknown): boolean => typeof value === 'object' && value !== null && ('$put' in value || '$change' in value || '$drop' in value);

/** A value as written in `sets`: a bind read from what the action was given or got back, else the literal. */
function resolved(value: unknown, sources: SetSources): unknown {
  return typeof value === 'object' && value !== null && '$bind' in value && typeof value.$bind === 'string' ? valueAt(sources, value.$bind) : value;
}

/**
 * The three edits of a list of groups with a `key` (0187), or `undefined` for a value that is not one. An edit with no key,
 * and a change of an item that is not there, give the list as it was, so nothing is told. A field the action was not given is
 * left out.
 */
function edited(held: unknown, value: unknown, sources: SetSources): unknown[] | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const written = value as { readonly $put?: unknown; readonly $change?: unknown; readonly $drop?: unknown };
  const list = (Array.isArray(held) ? held : []) as unknown[];
  const at = (key: unknown): number => (typeof key === 'string' && key !== '' ? list.findIndex(one => asRecord(one)['key'] === key) : -1);
  if (written.$drop !== undefined) {
    const found = at(resolved(written.$drop, sources));
    return found < 0 ? list : list.filter((_, index) => index !== found);
  }
  const fields = written.$put ?? written.$change;
  if (fields === undefined) return undefined;
  const item: Record<string, unknown> = {};
  for (const [name, field] of Object.entries(asRecord(resolved(fields, sources)))) {
    const given = resolved(field, sources);
    if (given !== undefined) item[name] = given;
  }
  const key = item['key'];
  if (typeof key !== 'string' || key === '') return list;
  const found = at(key);
  if (found < 0) return written.$put === undefined ? list : [...list, item];
  return list.map((one, index) => (index !== found ? one : written.$put === undefined ? { ...asRecord(one), ...item } : item));
}

function valueAt(from: unknown, path: string): unknown {
  let value: unknown = from;
  for (const key of path.split('.')) {
    if (typeof value !== 'object' || value === null) return undefined;
    value = ownValue(value as Readonly<Record<string, unknown>>, key);
  }
  return value;
}

/** Reads a dotted path such as `session.chosenPlan` out of shared state. */
export function stateAt(state: ContractState, path: string): unknown {
  return valueAt(state, path);
}
