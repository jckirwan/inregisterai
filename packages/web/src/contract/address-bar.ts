import { ownValue } from '../own.ts';
import type { StateSlice } from '@inregister/definition';
import { addressFields } from '@inregister/definition/address';
import type { AddressField } from '@inregister/definition/address';
import type { Plan } from '@inregister/definition/plan';
import { validate } from '@inregister/definition/schema';
import { unfit } from './judge.ts';
import type { Constraints } from './judge.ts';
import { initialState, stateAt, withStateAt } from './store.ts';
import type { ContractState, Store } from './store.ts';

/**
 * Fields of a slice kept in the page's address (record 0073), so a filtered view can be bookmarked and shared.
 *
 * The definition says which fields and under which names; a page says which slices its address holds. Reading is from an
 * address anyone can type, so each value is checked against the slice's shape and the starting value is used when it
 * does not fit. Writing replaces the history entry and leaves every name the slices do not own as it was.
 */

type Shape = StateSlice['shape'];
type Fields = Readonly<Record<string, unknown>>;

/** The longest a refused write is tried again for: browsers limit how often an address may change. */
const RETRY_EVERY = 1000;
const RETRIES = 10;

const isRecord = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);
const same = (one: unknown, other: unknown): boolean => JSON.stringify(one) === JSON.stringify(other);
const shapeOf = (slice: StateSlice, field: string): Shape | undefined => ownValue(slice.shape.properties, field) ?? slice.shape.values;

/** A visitor's own value never goes in an address (0073). The check refuses it; this holds it for a definition that was not checked. */
function fieldsOf(slice: StateSlice | undefined): AddressField[] {
  return slice === undefined || slice.visitor === true ? [] : addressFields(slice.address);
}

/** A list without blanks and repeats. */
const tidy = (items: readonly unknown[]): unknown[] => [...new Set(items.filter(item => typeof item !== 'string' || item.trim() !== ''))];

/** `a,b` as two items. `\,` is a comma inside an item and `\\` a backslash; any other backslash is itself. */
function splitList(text: string): string[] {
  const items = [''];
  for (let at = 0; at < text.length; at += 1) {
    const char = text[at] as string;
    const next = text[at + 1];
    if (char === '\\' && (next === ',' || next === '\\')) {
      items[items.length - 1] += next;
      at += 1;
    } else if (char === ',') items.push('');
    else items[items.length - 1] += char;
  }
  return items;
}

const joinList = (items: readonly unknown[]): string => items.map(item => String(item).replace(/[\\,]/g, '\\$&')).join(',');

/** One value of a field that is not a list, from its words. Undefined when the words are not such a value. */
function fromWords(text: string, shape: Shape, field: AddressField): unknown {
  if (shape.enum !== undefined) return shape.enum.find(option => String(option) === text);
  if (shape.type === 'string') return text;
  if (shape.type === 'boolean') return text === field.yes ? true : text === field.no ? false : undefined;
  if (shape.type !== 'number' && shape.type !== 'integer') return undefined;
  const number = /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(text) ? Number(text) : Number.NaN;
  return Number.isFinite(number) ? number : undefined;
}

/** The value of a field from every time its name is in the address. */
function fromAddress(all: readonly string[], shape: Shape, field: AddressField): unknown {
  if (shape.type !== 'array') return fromWords(all[0] as string, shape, field);
  const items = shape.items ?? {};
  const read = tidy(all.flatMap(splitList)).map(item => fromWords(item as string, items.enum === undefined ? { type: 'string' } : items, field));
  return read.includes(undefined) ? undefined : read;
}

/**
 * A slice's value as the address says it: each field kept there is what the address holds, or the starting value when the
 * name is missing or its words do not fit. Other fields stay. The same value is returned when nothing differs.
 */
export function readAddress(slice: StateSlice, value: unknown, search: string, constraints: Constraints = {}): unknown {
  const fields = fieldsOf(slice);
  const initial: Fields = isRecord(slice.initial) ? slice.initial : {};
  const before: Fields = isRecord(value) ? value : initial;
  const params = new URLSearchParams(search);
  const make = (use: (field: AddressField) => unknown): Record<string, unknown> => {
    const next: Record<string, unknown> = { ...before };
    for (const field of fields) {
      const found = use(field);
      if (found === undefined) delete next[field.field];
      else if (!same(found, ownValue(next, field.field))) next[field.field] = found;
    }
    return next;
  };
  let next = make(field => {
    const shape = shapeOf(slice, field.field);
    const all = params.getAll(field.name);
    if (shape === undefined || all.length === 0) return ownValue(initial, field.field);
    const found = fromAddress(all, shape, field);
    return found !== undefined && validate(found, shape, field.field).length === 0 ? found : ownValue(initial, field.field);
  });
  // A value that does not meet the slice's rules is the starting value, as one that does not fit its shape is (0125).
  if (validate(next, slice.shape, 'state').length > 0 || unfit(slice, constraints, undefined, next).length > 0) next = make(field => ownValue(initial, field.field));
  return same(next, before) ? before : next;
}

/** The words of one field, or undefined when it is left out: at its starting value, or not of its shape. */
function toWords(slice: StateSlice, field: AddressField, value: unknown): string | undefined {
  const shape = shapeOf(slice, field.field);
  if (shape === undefined || value === undefined || validate(value, shape, field.field).length > 0) return undefined;
  const initial = isRecord(slice.initial) ? ownValue(slice.initial, field.field) : undefined;
  if (shape.type === 'array') {
    const items = tidy(value as unknown[]);
    return same(items, Array.isArray(initial) ? tidy(initial) : initial) ? undefined : joinList(items);
  }
  if (same(value, initial)) return undefined;
  if (shape.type === 'boolean') return value === true ? field.yes : field.no;
  return String(value);
}

/** Form encoding, with commas left readable and `'` written as a browser would write it, so what is written is what is read back. */
const encode = (text: string): string =>
  encodeURIComponent(text.replace(/\p{Surrogate}/gu, '�'))
    .replace(/%20/g, '+')
    .replace(/%2C/g, ',')
    .replace(/'/g, '%27');

/**
 * The query for these slices laid into one that is there: `search` with each owned name taken out and written again after
 * the rest. Names no slice owns stay byte for byte. Returns `?...`, or an empty string.
 */
export function writeAddress(parts: readonly { readonly slice: StateSlice; readonly value: unknown }[], search: string): string {
  const owned = new Set(parts.flatMap(part => fieldsOf(part.slice).map(field => field.name)));
  const kept = search
    .replace(/^\?/, '')
    .split('&')
    .filter(segment => segment !== '' && !owned.has([...new URLSearchParams(segment).keys()][0] ?? ''));
  for (const { slice, value } of parts) {
    for (const field of fieldsOf(slice)) {
      const words = toWords(slice, field, isRecord(value) ? ownValue(value, field.field) : undefined);
      if (words !== undefined) kept.push(`${encode(field.name)}=${encode(words)}`);
    }
  }
  return kept.length === 0 ? '' : `?${kept.join('&')}`;
}

/**
 * The state a page starts from at this address, for a server that draws it: the starting state, or `state`, with each of the
 * page's `address` slices read from the query.
 */
export function stateForAddress(
  definition: { readonly contract: { readonly state: Readonly<Record<string, StateSlice>>; readonly constraints?: Constraints } },
  address: readonly string[] | undefined,
  search: string,
  state: ContractState = initialState(definition.contract.state),
): ContractState {
  let next = state;
  for (const name of address ?? []) {
    const slice = Object.hasOwn(definition.contract.state, name) ? definition.contract.state[name] : undefined;
    if (slice !== undefined && fieldsOf(slice).length > 0) next = withStateAt(next, name, readAddress(slice, stateAt(next, name), search, definition.contract.constraints));
  }
  return next;
}

/**
 * For each name in a page's address, the page's path and query as the view is now, ready for another value of that name:
 * `/books?q=sea&page=` for `page`. So a link to another page of a list keeps what it is narrowed and sorted by (0088). A
 * page reads it as `address.<name>`. Names no slice owns stay as `search` has them.
 */
export function addressLinks(
  definition: { readonly contract: { readonly state: Readonly<Record<string, StateSlice>> } },
  page: { readonly route?: string; readonly address?: readonly string[] },
  state: ContractState,
  search = '',
): Readonly<Record<string, string>> {
  const { route } = page;
  if (route === undefined) return {};
  const parts = (page.address ?? []).flatMap(name => (Object.hasOwn(definition.contract.state, name) ? [{ name, slice: definition.contract.state[name] as StateSlice, value: stateAt(state, name) }] : []));
  const links: Record<string, string> = {};
  for (const { name, slice } of parts) {
    for (const field of fieldsOf(slice)) {
      const initial = isRecord(slice.initial) ? slice.initial[field.field] : undefined;
      // The field itself is put back to its start, which is never written, and then named last.
      const without = parts.map(part => (part.name === name && isRecord(part.value) ? { ...part, value: { ...part.value, [field.field]: initial } } : part));
      const rest = new URLSearchParams(search);
      const query = writeAddress(without, rest.has(field.name) ? search.replace(/^\?/, '').split('&').filter(segment => !new URLSearchParams(segment).has(field.name)).join('&') : search);
      links[field.name] = `${route}${query === '' ? '?' : `${query}&`}${encode(field.name)}=`;
    }
  }
  return links;
}

/** What the layer needs of a browser: where it is, its history, and `popstate`. The window fits this. */
export interface AddressHost {
  readonly location: { readonly pathname: string; readonly search: string; readonly hash: string };
  readonly history: { readonly state: unknown; replaceState(state: unknown, title: string, url: string): void };
  addEventListener(type: 'popstate', listener: (event: Event) => void): void;
  removeEventListener(type: 'popstate', listener: (event: Event) => void): void;
}

export interface AddressOptions {
  /** Left out, such as on a server, nothing is read or written. */
  readonly host: AddressHost | undefined;
  readonly slices: Readonly<Record<string, StateSlice>>;
  /** What a slice's `must` names (0125). */
  readonly constraints?: Constraints;
  readonly store: Store<ContractState>;
  /** The plan as it is now: it says which slices each page's address holds. */
  readonly plan: () => Plan;
  /** Says whether a `popstate` was the overlay stack's own. Give one made before this, so it hears each pop first. */
  readonly overlays?: { tookPop(event: Event): boolean };
  readonly report: (reason: string) => void;
  /** How long before a refused write is tried again. For tests. */
  readonly retryEvery?: number;
}

/** Keeps the store and the address the same, for the page that was entered last. */
export interface AddressKeeper {
  /** A page was entered. Its address is read when it is another page, or another path, than the last. */
  enter(page: string): void;
  /** The site changed the query of the page it is on: read it again. */
  changed(): void;
  /** A slice is joining the store: its value as the address says it. */
  joining(name: string, value: unknown): unknown;
  close(): void;
}

export function createAddressKeeper(options: AddressOptions): AddressKeeper {
  const { host, slices, store } = options;
  if (host === undefined) return { enter: () => undefined, changed: () => undefined, joining: (_name, value) => value, close: () => undefined };
  let page: string | undefined;
  let path = '';
  /** Each slice read for this page, with its address fields as last seen, so only a change writes. */
  const seen = new Map<string, string>();
  let retry: ReturnType<typeof setTimeout> | undefined;
  let tries = 0;

  const listed = (): string[] => (page === undefined ? [] : (options.plan().pages[page]?.address ?? []).filter(name => Object.hasOwn(slices, name) && fieldsOf(slices[name]).length > 0));
  const fieldsText = (name: string, value: unknown): string => JSON.stringify(fieldsOf(ownValue(slices, name)).map(field => (isRecord(value) ? ownValue(value, field.field) : undefined)));

  const stopRetry = (): void => {
    if (retry !== undefined) clearTimeout(retry);
    retry = undefined;
  };

  const write = (): void => {
    stopRetry();
    // The site moved on and has not said where to yet: this address is not this page's.
    if (host.location.pathname !== path || seen.size === 0) return;
    const parts = [...seen.keys()].map(name => ({ slice: ownValue(slices, name) as StateSlice, value: stateAt(store.get(), name) }));
    const next = writeAddress(parts, host.location.search);
    if (next === host.location.search) {
      tries = 0;
      return;
    }
    try {
      host.history.replaceState(host.history.state, '', `${host.location.pathname}${next}${host.location.hash}`);
    } catch {
      // Refused. It is checked below, as a write a browser drops without a word is.
    }
    if (host.location.search === next) tries = 0;
    else if (tries < RETRIES) {
      tries += 1;
      retry = setTimeout(write, options.retryEvery ?? RETRY_EVERY);
    } else {
      tries = 0;
      options.report(`The address of "${page ?? ''}" could not be written: the browser refused it ${RETRIES} times. The page keeps its values, and the next change tries again.`);
    }
  };

  const read = (name: string, value: unknown): unknown => {
    const next = readAddress(ownValue(slices, name) as StateSlice, value, host.location.search, options.constraints);
    seen.set(name, fieldsText(name, next));
    return next;
  };

  /** Reads every listed slice that is in the store. One that joins later is read as it joins. */
  const readAll = (): void => {
    stopRetry();
    let next = store.get();
    for (const name of listed()) {
      const value = stateAt(next, name);
      if (value !== undefined) next = withStateAt(next, name, read(name, value));
    }
    store.set(next);
  };

  const stopStore = store.subscribe(state => {
    let changed = false;
    for (const [name, before] of seen) {
      const now = fieldsText(name, stateAt(state, name));
      if (now === before) continue;
      seen.set(name, now);
      changed = true;
    }
    if (changed) write();
  });

  const onPop = (event: Event): void => {
    if (host.location.pathname !== path) return;
    // An overlay's entry is about the overlay, not the filters: the state stands, and is written to the entry arrived at.
    const state = host.history.state;
    if (options.overlays?.tookPop(event) === true || (isRecord(state) && state['irOverlay'] !== undefined)) write();
    else readAll();
  };
  host.addEventListener('popstate', onPop);

  return {
    enter(next) {
      if (next === page && host.location.pathname === path) return;
      page = next;
      path = host.location.pathname;
      seen.clear();
      readAll();
    },
    changed() {
      if (host.location.pathname === path) readAll();
    },
    joining: (name, value) => (host.location.pathname === path && listed().includes(name) ? read(name, value) : value),
    close() {
      stopRetry();
      stopStore();
      host.removeEventListener('popstate', onPop);
    },
  };
}
