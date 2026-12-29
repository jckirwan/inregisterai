/**
 * One question has at most one request on its way, and a primed answer is an answer (record 0148).
 * Each way a second request could start is held here.
 */
import { describe, expect, test } from 'bun:test';
import type { Action, Api, Call, StateSlice } from '@inregister/definition';
import { changedKey, entryHash } from '@inregister/definition/plan';
import { createCache, FOLLOW_SHARE, stableText } from '../src/contract/cache.ts';
import { followData } from '../src/contract/follow-data.ts';
import type { FollowedItem } from '../src/contract/follow-data.ts';
import { createContractLayer } from '../src/contract/layer.ts';
import type { ContractLayer, ContractLayerOptions } from '../src/contract/layer.ts';

const list = { type: 'object', properties: { items: { type: 'array' } }, required: ['items'] };
const CALLS = {
  'books.list': { purpose: 'x', backend: { method: 'GET', path: '/books' }, returns: list, fresh: 60 },
  'films.list': { purpose: 'x', backend: { method: 'GET', path: '/films' }, returns: list, fresh: 60 },
  'team.list': { purpose: 'x', backend: { method: 'GET', path: '/team' }, returns: list, changes: { by: ['teamId'] } },
  'books.add': { purpose: 'x', backend: { method: 'POST', path: '/books' }, returns: { type: 'object' } },
} as unknown as Record<string, Call>;

const wait = (ms = 0): Promise<void> => new Promise(done => setTimeout(done, ms));

/** A backend that takes a moment, counts each question, and says when two requests for one question are out at once. */
function backend() {
  const asked: string[] = [];
  const out = new Map<string, number>();
  const together: string[] = [];
  return {
    asked,
    together,
    times: (question: string): number => asked.filter(one => one === question).length,
    async call(name: string, input?: unknown): Promise<unknown> {
      const question = `${name} ${stableText(input ?? {})}`;
      asked.push(question);
      const now = (out.get(question) ?? 0) + 1;
      out.set(question, now);
      if (now > 1) together.push(question);
      await wait(5);
      out.set(question, now - 1);
      return { items: [] };
    },
  };
}

const layerOf = (client: unknown, more: Partial<ContractLayerOptions> = {}): ContractLayer => createContractLayer({ client: client as never, state: {}, actions: {}, calls: CALLS, keepAs: 'one-request', ...more });
/** Shows data as a page does, `ir-page` and the React adapter alike. */
const show = (layer: ContractLayer, items: Readonly<Record<string, FollowedItem>>) => {
  const followed = followData(layer, { page: 'shelf', items, changed: () => undefined });
  followed.set(layer.state.get());
  const stop = layer.state.subscribe(next => followed.set(next));
  return { followed, stop: () => (stop(), followed.stop()) };
};

describe('one question, one request on its way', () => {
  test('everyone who asks meanwhile joins it: two pages, a read, a refetch', async () => {
    const api = backend();
    const layer = layerOf(api);
    show(layer, { books: { call: 'books.list' } });
    show(layer, { shelf: { call: 'books.list' } });
    layer.query('books.list').refetch();
    await layer.load({ name: 'other', data: { books: { call: 'books.list' } } } as never);
    expect(api.asked).toEqual(['books.list {}']);
    layer.close();
  });

  test('an effect a framework runs twice asks once', async () => {
    const api = backend();
    const layer = layerOf(api);
    show(layer, { books: { call: 'books.list' } }).stop();
    show(layer, { books: { call: 'books.list' } });
    await wait(20);
    expect(api.asked).toHaveLength(1);
    layer.close();
  });

  test('no input, an empty one and one whose fields are not set are the same question', async () => {
    const api = backend();
    const cache = createCache({ calls: () => CALLS, client: api });
    await Promise.all([cache.read('books.list'), cache.read('books.list', {}), cache.read('books.list', { search: undefined })]);
    expect(api.asked).toHaveLength(1);
    // Nothing chosen, said as null, is sent, so it is another question. So is an empty text.
    await Promise.all([cache.read('books.list', { search: null }), cache.read('books.list', { search: '' })]);
    expect(api.asked).toHaveLength(3);
    cache.close();
  });
});

describe('a primed answer is an answer', () => {
  test('a page drawn over primed calls asks nothing, and each call is asked once when marked old', async () => {
    const api = backend();
    const layer = layerOf(api);
    // Primed with no input, and shown by a card that writes an empty one.
    expect(layer.prime('books.list', undefined, { items: [] })).toBe(true);
    expect(layer.prime('films.list', undefined, { items: [] })).toBe(true);
    const { followed } = show(layer, { books: { call: 'books.list', input: {} }, films: { call: 'films.list' } });
    expect(followed.status).toEqual({ books: 'ready', films: 'ready' });
    await wait(20);
    expect(api.asked).toEqual([]);
    layer.invalidate(['books.list', 'films.list']);
    await wait(20);
    expect(api.asked).toEqual(['books.list {}', 'films.list {}']);
    layer.close();
  });

  test('marked old before the page is drawn, it is asked once, by the drawing', async () => {
    const api = backend();
    const layer = layerOf(api);
    layer.prime('books.list', undefined, { items: [] });
    layer.invalidate(['books.list']);
    show(layer, { books: { call: 'books.list' } });
    await wait(20);
    expect(api.asked).toHaveLength(1);
    layer.close();
  });
});

describe('marked old while a request is on its way', () => {
  test('one more follows it, however often it is said, and never beside it', async () => {
    const api = backend();
    const layer = layerOf(api);
    show(layer, { books: { call: 'books.list' } });
    for (let turn = 0; turn < 3; turn += 1) layer.invalidate(['books.list']);
    await wait(30);
    expect(api.asked).toHaveLength(2);
    expect(api.together).toEqual([]);
    layer.close();
  });

  const state = { shelf: { purpose: 'x', shape: { type: 'object', properties: { search: { type: 'string' } } }, initial: { search: '' }, keep: 'page' } } as unknown as Record<string, StateSlice>;
  const books: Readonly<Record<string, FollowedItem>> = { books: { call: 'books.list', input: { search: { $bind: 'state.shelf.search' } } } };
  const found = 'books.list {"search":"sea"}';

  for (const call of [undefined, 'books.add'])
    test(`an action that ${call === undefined ? 'changes' : 'makes a call and changes'} the question and marks the call old asks the new question once`, async () => {
      const api = backend();
      const actions = { 'shelf.find': { purpose: 'x', ...(call === undefined ? {} : { call }), sets: { 'shelf.search': { $bind: 'args.search' } }, invalidates: ['books.list'] } } as unknown as Record<string, Action>;
      const layer = layerOf(api, { state, actions });
      show(layer, books);
      await wait(20);
      await layer.run({ action: 'shelf.find', args: { search: 'sea' } });
      await wait(30);
      expect(api.times(found)).toBe(1);
      layer.close();
    });

  test('an action it runs that only changes state does not ask again for the same change', async () => {
    const api = backend();
    const actions = {
      'shelf.add': { purpose: 'x', call: 'books.add', invalidates: ['books.list'], runs: [{ action: 'shelf.clear' }] },
      'shelf.clear': { purpose: 'x', sets: { 'shelf.search': '' }, invalidates: ['books.list'] },
    } as unknown as Record<string, Action>;
    const layer = layerOf(api, { state, actions });
    show(layer, books);
    await wait(20);
    await layer.run({ action: 'shelf.add', args: {} });
    await wait(30);
    expect(api.times('books.list {"search":""}')).toBe(2);
    layer.close();
  });

  test('a request from before the action is not taken for its answer', async () => {
    const api = backend();
    const actions = { 'shelf.add': { purpose: 'x', invalidates: ['books.list'] } } as unknown as Record<string, Action>;
    const layer = layerOf(api, { state, actions });
    show(layer, books);
    await layer.run({ action: 'shelf.add', args: {} });
    await wait(30);
    expect(api.asked).toHaveLength(2);
    expect(api.together).toEqual([]);
    layer.close();
  });
});

describe('one change the backend signals', () => {
  /** A site showing more entries of a call than it follows one by one, and the registry's keys for one change. */
  async function crowded(shown = FOLLOW_SHARE + 2) {
    const api = backend();
    const followed = new Map<string, Set<() => void>>();
    const follow = (key: string, onSignal: () => void) => {
      const heard = followed.get(key) ?? new Set();
      followed.set(key, heard.add(onSignal));
      return () => void heard.delete(onSignal);
    };
    const cache = createCache({ calls: () => CALLS, client: api, follow });
    const stops = Array.from({ length: shown }, (_, index) => cache.query('team.list', { teamId: `t-${index}` }).subscribe(() => undefined));
    await wait(30);
    api.asked.length = 0;
    const send = async (...keys: string[]): Promise<void> => {
      for (const key of keys) for (const listener of [...(followed.get(key) ?? [])]) listener();
      await wait(30);
    };
    return { api, cache, stops, send, hash: (index: number) => entryHash('team.list', ['teamId'], { teamId: `t-${index}` }) };
  }

  test('of one entry, on its own key and the key for any, asks that entry once and leaves the others with a key alone', async () => {
    const { api, cache, send, hash } = await crowded();
    await send(changedKey('team.list', await hash(0)), changedKey('team.list', 'any'));
    expect(api.times('team.list {"teamId":"t-0"}')).toBe(1);
    // Those past the share cannot tell whose it was, so each is asked, once.
    expect(api.asked).toHaveLength(3);
    cache.close();
  });

  test('of the whole call, on both its keys, asks every entry once', async () => {
    const { api, cache, send } = await crowded();
    await send(changedKey('team.list'), changedKey('team.list', 'any'));
    expect(api.asked).toHaveLength(FOLLOW_SHARE + 2);
    expect(new Set(api.asked).size).toBe(FOLLOW_SHARE + 2);
    cache.close();
  });
});

describe('a visitor who arrives', () => {
  test('is asked for once, also by one who listens as the status changes', async () => {
    const api = backend();
    const apis = { shop: { purpose: 'x', session: { source: 'visitor-session' } } } as unknown as Record<string, Api>;
    const calls = { 'orders.list': { purpose: 'x', visitor: true, backend: { method: 'GET', path: '/orders', api: 'shop' }, returns: list } } as unknown as Record<string, Call>;
    const layer = layerOf({ call: api.call, session: async () => ({ signedIn: true, subject: 'v-1' }) }, { apis, calls });
    expect(layer.visitor.used).toBe(true);
    let listening = false;
    layer.state.subscribe(() => {
      if (listening || layer.visitor.status() !== 'signed-in') return;
      listening = true;
      layer.query('orders.list').subscribe(() => undefined);
    });
    await wait(40);
    expect(listening).toBe(true);
    expect(api.asked).toHaveLength(1);
    layer.close();
  });
});
