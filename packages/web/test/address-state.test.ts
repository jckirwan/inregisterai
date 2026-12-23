/** Fields of a slice kept in the page's address (0073): what is written, what is read, and what the layer does with it. */
import { describe, expect, test } from 'bun:test';
import type { StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import { createAddressKeeper, readAddress, stateForAddress, writeAddress } from '../src/contract/address-bar.ts';
import type { AddressHost } from '../src/contract/address-bar.ts';
import { createContractLayer } from '../src/contract/layer.ts';
import { createOverlayStack } from '../src/contract/overlays.ts';
import { createStore, stateAt } from '../src/contract/store.ts';
import type { ContractState } from '../src/contract/store.ts';

const FILTERS: StateSlice = {
  purpose: 'What the list is narrowed by.',
  shape: {
    type: 'object',
    properties: {
      query: { type: 'string' },
      authors: { type: 'array', items: { type: 'string' } },
      kinds: { type: 'array', items: { enum: ['novel', 'poems'] } },
      sort: { enum: ['new', 'low'] },
      low: { type: 'string' },
      copies: { type: 'integer' },
      offers: { type: 'boolean' },
      open: { type: 'boolean' },
      note: { type: 'string' },
    },
  },
  initial: { query: '', authors: [], kinds: [], sort: 'new', low: '', copies: 0, offers: false, open: true, note: '' },
  address: { query: 'q', authors: 'author', kinds: 'kind', sort: 'sort', low: 'from', copies: 'copies', offers: { name: 'offer', yes: 'y', no: 'n' }, open: 'open' },
};

const initial = FILTERS.initial as Record<string, unknown>;
const value = (change: Record<string, unknown>): Record<string, unknown> => ({ ...initial, ...change });
const written = (change: Record<string, unknown>, before = ''): string => writeAddress([{ slice: FILTERS, value: value(change) }], before);
const read = (search: string, from: unknown = initial): Record<string, unknown> => readAddress(FILTERS, from, search) as Record<string, unknown>;

describe('writing the address', () => {
  test('fields at their default are left out', () => {
    expect(written({})).toBe('');
    expect(written({ query: 'sea view', low: '007', note: 'never in the address' })).toBe('?q=sea+view&from=007');
  });

  test('yes or no takes the words the slice picks, and a field that starts yes is written when off', () => {
    expect(written({ offers: true })).toBe('?offer=y');
    expect(written({ open: false })).toBe('?open=0');
  });

  test('a list is written with commas, without blanks or repeats, and a comma inside an item is escaped', () => {
    expect(written({ authors: ['austen', ' ', 'eliot', 'austen', ''] })).toBe('?author=austen,eliot');
    expect(written({ authors: ['a,b', 'c\\d'] })).toBe('?author=a%5C,b,c%5C%5Cd');
    expect(read(written({ authors: ['a,b', 'c\\d', 'e & f=#'] }))['authors']).toEqual(['a,b', 'c\\d', 'e & f=#']);
  });

  test('names the slice does not own are left as they were, byte for byte and in order', () => {
    expect(written({ query: 'x' }, '?utm=a%20b&q=old&flag&z=1,2')).toBe('?utm=a%20b&flag&z=1,2&q=x');
    expect(written({}, '?q=old&utm=1')).toBe('?utm=1');
  });
});

describe('reading the address', () => {
  test('a name that is missing means the starting value, whatever the state held', () => {
    expect(read('', value({ query: 'x', offers: true, note: 'kept' }))).toEqual(value({ note: 'kept' }));
  });

  test('an old link reads: commas plain or encoded, repeated names joined, blanks and repeats dropped', () => {
    expect(read('?author=A,B&author=C%2CA,,%20&from=1850&offer=y').authors).toEqual(['A', 'B', 'C']);
    expect(read('?q=a&q=b').query).toBe('a');
    expect(read('?q=%E0%A4%A').query).toBeString();
  });

  test('a value that does not fit its shape is the starting value, with no error', () => {
    const got = read('?kind=novel,maps&sort=high&copies=2.5&offer=1&open=yes&q=ok');
    expect(got).toEqual(value({ query: 'ok' }));
    expect(read('?copies=3&kind=poems,novel&sort=low')).toEqual(value({ copies: 3, kinds: ['poems', 'novel'], sort: 'low' }));
    expect(read('?copies=0x10').copies).toBe(0);
    expect(read('?copies=%203').copies).toBe(0);
  });

  test('a server reads the state a page starts from', () => {
    const definition = { contract: { state: { filters: FILTERS, other: FILTERS } } };
    const state = stateForAddress(definition, ['filters'], '?q=sea');
    expect(stateAt(state, 'filters.query')).toBe('sea');
    expect(stateAt(state, 'other.query')).toBe('');
  });
});

/** A browser's location and history, enough to see what the layer does. Real history is in address-history.test.ts. */
type Fake = AddressHost & { href(): string; go(to: string, state?: unknown): void; back(to: string, state?: unknown): void; writes: number; refuse: number };
function fakeHost(address: string): Fake {
  const listeners = new Set<(event: Event) => void>();
  let url = new URL(address, 'http://site.test');
  const host = {
    writes: 0,
    refuse: 0,
    location: {
      get pathname() {
        return url.pathname;
      },
      get search() {
        return url.search;
      },
      get hash() {
        return url.hash;
      },
    },
    history: {
      state: null as unknown,
      replaceState(state: unknown, _title: string, to: string) {
        host.writes += 1;
        if (host.refuse > 0) {
          host.refuse -= 1;
          throw new Error('SecurityError');
        }
        host.history.state = state;
        url = new URL(to, url);
      },
    },
    addEventListener: (_type: string, listener: (event: Event) => void) => void listeners.add(listener),
    removeEventListener: (_type: string, listener: (event: Event) => void) => void listeners.delete(listener),
    href: () => `${url.pathname}${url.search}${url.hash}`,
    go(to: string, state: unknown = null) {
      url = new URL(to, url);
      host.history.state = state;
    },
    back(to: string, state: unknown = null) {
      host.go(to, state);
      for (const listener of listeners) listener({ type: 'popstate' } as Event);
    },
  };
  return host as never;
}

const plan: Plan = {
  owners: { list: { provides: ['list', 'list.set'], slices: ['list'], hasCode: false, wait: 100 } },
  names: { list: 'list', 'list.set': 'list' },
  always: [],
  pages: { results: { activates: ['list'], warms: [], address: ['list'] }, detail: { activates: [], warms: [] } },
};

const layerOn = (host: AddressHost, slice: StateSlice = FILTERS, given: Plan = plan) =>
  createContractLayer({
    state: { list: slice },
    actions: { 'list.set': { purpose: 'Sets the words.', takes: { type: 'object', properties: { query: { type: 'string' } } }, sets: { 'list.query': { $bind: 'args.query' } } } },
    plan: given,
    address: host,
    keepAs: 'address-test',
  });

describe('the layer and the address', () => {
  test('entering a page reads its address before anything is drawn, and never writes it', () => {
    const host = fakeHost('/results?q=sea&from=abc#top');
    const layer = layerOn(host);
    const seen: unknown[] = [];
    layer.state.subscribe(state => seen.push(stateAt(state, 'list.query')));
    layer.enter('results');
    expect(stateAt(layer.state.get(), 'list.query')).toBe('sea');
    // The slice never showed its starting value on the way.
    expect(seen).toEqual(['sea']);
    expect(host.writes).toBe(0);
    layer.close();
  });

  test('a change replaces the entry, keeping the path, the hash and the history state', async () => {
    const host = fakeHost('/results?utm=1#top');
    host.go('/results?utm=1#top', { mine: true });
    const layer = layerOn(host);
    layer.enter('results');
    await layer.run({ action: 'list.set', args: { query: 'sea' } });
    expect(host.href()).toBe('/results?utm=1&q=sea#top');
    expect(host.history.state).toEqual({ mine: true });
    layer.close();
  });

  test('Back and Forward read the address, and another page is not written to', async () => {
    const host = fakeHost('/results');
    const layer = layerOn(host);
    layer.enter('results');
    host.back('/results?q=earlier');
    expect(stateAt(layer.state.get(), 'list.query')).toBe('earlier');
    // The site moved on, and has not drawn the new page yet: nothing is written onto its address.
    host.go('/item/3');
    await layer.run({ action: 'list.set', args: { query: 'late' } });
    expect(host.href()).toBe('/item/3');
    layer.enter('detail');
    host.go('/results?q=again');
    layer.enter('results');
    expect(stateAt(layer.state.get(), 'list.query')).toBe('again');
    layer.close();
  });

  test('a redraw of the same page does not read again, and a site that changed the query says so', () => {
    const host = fakeHost('/results?q=one');
    const layer = layerOn(host);
    layer.enter('results');
    host.go('/results?q=two');
    layer.enter('results');
    expect(stateAt(layer.state.get(), 'list.query')).toBe('one');
    layer.addressChanged();
    expect(stateAt(layer.state.get(), 'list.query')).toBe('two');
    layer.close();
  });

  test('an entry of the overlay stack is written from the state, never read', () => {
    const host = fakeHost('/results?q=now');
    const layer = layerOn(host);
    layer.enter('results');
    host.back('/results?q=stale', { irOverlay: 'window' });
    expect(stateAt(layer.state.get(), 'list.query')).toBe('now');
    expect(host.href()).toBe('/results?q=now');
    layer.close();
  });

  test('a field in the address is never taken from storage', () => {
    const items = new Map([['address-test:list', JSON.stringify(value({ query: 'kept', note: 'kept note' }))]]);
    const globals = globalThis as { sessionStorage?: unknown };
    const before = globals.sessionStorage;
    globals.sessionStorage = { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, text: string) => void items.set(key, text), removeItem: (key: string) => void items.delete(key) };
    try {
      const layer = layerOn(fakeHost('/results'), { ...FILTERS, keep: 'tab' });
      layer.enter('results');
      expect(stateAt(layer.state.get(), 'list.query')).toBe('');
      expect(stateAt(layer.state.get(), 'list.note')).toBe('kept note');
      layer.close();
    } finally {
      globals.sessionStorage = before;
    }
  });

  test('a visitor slice keeps what was pressed or typed in the address (0092)', async () => {
    const host = fakeHost('/results?q=sea');
    const layer = layerOn(host, { ...FILTERS, visitor: true });
    layer.enter('results');
    expect(stateAt(layer.state.get(), 'list.query')).toBe('sea');
    await layer.run({ action: 'list.set', args: { query: 'shore' } });
    expect(host.href()).toBe('/results?q=shore');
    layer.close();
  });

  test('a write the browser refuses is tried again, and reported when it never works', async () => {
    const host = fakeHost('/results');
    const store = createStore<ContractState>({ list: initial });
    const reports: string[] = [];
    const keeper = createAddressKeeper({ host, slices: { list: FILTERS }, store, plan: () => plan, report: reason => void reports.push(reason), retryEvery: 5 });
    keeper.enter('results');
    host.refuse = 1;
    store.set({ list: value({ query: 'sea' }) });
    expect(host.href()).toBe('/results');
    await Bun.sleep(30);
    expect(host.href()).toBe('/results?q=sea');
    host.refuse = 1000;
    store.set({ list: value({ query: 'other' }) });
    await Bun.sleep(200);
    expect(reports.join(' ')).toContain('could not be written');
    const tries = host.writes;
    await Bun.sleep(30);
    expect(host.writes).toBe(tries);
    keeper.close();
  });

  test('an owner with code of its own joins already filtered', async () => {
    const coded: Plan = { ...plan, owners: { list: { provides: ['list', 'list.set'], slices: ['list'], hasCode: true, wait: 1000 } } };
    const layer = createContractLayer({ state: { list: FILTERS }, actions: {}, plan: coded, address: fakeHost('/results?q=sea'), modules: { list: async () => ({}) } });
    const words: unknown[] = [];
    layer.state.subscribe(state => words.push(stateAt(state, 'list.query')));
    layer.enter('results');
    await layer.need('list', 'test');
    expect(words).toEqual(['sea']);
    layer.close();
  });

  test('a sign-in step drawn in the place of the page gives the same view back', () => {
    // The step is at the same address, so only the page entered changes.
    const layer = layerOn(fakeHost('/results?q=sea&offer=y'));
    layer.enter('results');
    layer.enter('sign-in');
    layer.enter('results');
    expect(stateAt(layer.state.get(), 'list.query')).toBe('sea');
    expect(stateAt(layer.state.get(), 'list.offers')).toBe(true);
    layer.close();
  });

  test('closing the layer stops it', async () => {
    const host = fakeHost('/results');
    const layer = layerOn(host);
    layer.enter('results');
    layer.close();
    host.back('/results?q=sea');
    expect(stateAt(layer.state.get(), 'list.query')).toBe('');
  });

  test('the overlay stack says which pops were its own', () => {
    const listeners: ((event: Event) => void)[] = [];
    const history = { state: null, pushState: () => undefined, go: () => undefined };
    const stack = createOverlayStack({ window: { history: history as never, addEventListener: ((_type: string, listener: (event: Event) => void) => void listeners.push(listener)) as never, removeEventListener: () => undefined } });
    stack.register('window');
    stack.open('window');
    const mine = {} as Event;
    for (const listener of listeners) listener(mine);
    expect(stack.tookPop(mine)).toBe(true);
    const other = {} as Event;
    for (const listener of listeners) listener(other);
    expect(stack.tookPop(other)).toBe(false);
  });
});
