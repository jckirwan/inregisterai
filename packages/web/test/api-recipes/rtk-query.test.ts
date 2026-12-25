import { afterAll, beforeEach, describe, expect, test } from 'bun:test';
import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query';
import type { Connector, ConnectorRequest } from '../../src/contract/connector.ts';
import { createContractLayer } from '../../src/contract/layer.ts';
import { rtkQueryConnector } from '../../../../recipes/api-rtk-query/connector.ts';
import { markOld } from '../../../../recipes/api-rtk-query/mark-old.ts';
import { proveConnector } from './conformance.ts';

interface Seen { method: string; path: string; search: string; auth: string | null; body: string; signal: AbortSignal }
const seen: Seen[] = [];
let held: (() => void) | undefined;
let books = [{ id: '1', title: 'One' }];

const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const url = new URL(request.url);
    seen.push({ method: request.method, path: url.pathname, search: url.search, auth: request.headers.get('authorization'), body: await request.text(), signal: request.signal });
    if (url.pathname === '/slow') await new Promise<void>(done => { held = done; setTimeout(done, 2000); });
    if (url.pathname.startsWith('/status/')) return Response.json({ why: 'no' }, { status: Number(url.pathname.slice(8)) });
    if (url.pathname === '/html') return new Response('<p>', { status: Number(url.searchParams.get('as')) });
    if (url.pathname === '/echo') {
      const q = url.searchParams.get('q');
      await Bun.sleep(q === 'a' ? 30 : 5);
      return Response.json({ q });
    }
    return Response.json(books);
  },
});
const base = `http://localhost:${server.port}`;
afterAll(() => server.stop(true));
beforeEach(() => { seen.length = 0; books = [{ id: '1', title: 'One' }]; });

const api = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: base, prepareHeaders: headers => { headers.set('authorization', 'Bearer example-secret'); return headers; } }),
  tagTypes: ['Book'],
  endpoints: build => ({
    listBooks: build.query<{ id: string; name: string }[], void>({
      query: () => '/books',
      transformResponse: (all: { id: string; title: string }[]) => all.map(one => ({ id: one.id, name: one.title })),
      providesTags: ['Book'],
    }),
    addBook: build.mutation<unknown, { title: string }>({ query: body => ({ url: '/books', method: 'POST', body }), invalidatesTags: ['Book'] }),
    echo: build.query<{ q: string }, { q: string }>({ query: ({ q }) => `/echo?q=${q}` }),
    status: build.query<unknown, number>({ query: status => `/status/${status}` }),
    html: build.query<unknown, number>({ query: as => `/html?as=${as}` }),
    slow: build.query<unknown, void>({ query: () => '/slow' }),
    slowWrite: build.mutation<unknown, void>({ query: () => ({ url: '/slow', method: 'POST' }) }),
    timed: build.query<unknown, void>({ query: () => ({ url: '/slow', timeout: 20 }) }),
    dead: build.query<unknown, void>({ query: () => 'http://localhost:1/nothing' }),
    own: build.query<{ from: string }, void>({ queryFn: () => ({ data: { from: 'queryFn' } }) }),
    broken: build.query<unknown, void>({ query: () => '/books', transformResponse: () => { throw new Error('bad shape'); } }),
  }),
});

const makeStore = () => configureStore({ reducer: combineReducers({ [api.reducerPath]: api.reducer }), middleware: get => get().concat(api.middleware) });

const routes = {
  'books.list': { query: 'listBooks' },
  'books.add': { mutation: 'addBook' },
  echo: { query: 'echo' },
  status: { query: 'status', arg: (input: Readonly<Record<string, unknown>>) => input['status'] },
  html: { query: 'html', arg: (input: Readonly<Record<string, unknown>>) => input['as'] },
  slow: { query: 'slow' },
  'slow.write': { mutation: 'slowWrite' },
  timed: { query: 'timed' },
  dead: { query: 'dead' },
  own: { query: 'own' },
  broken: { query: 'broken' },
} as const;

const request = (name: string, input: Record<string, unknown> = {}, signal?: AbortSignal): ConnectorRequest => ({ name, method: 'GET', url: `${base}/books`, headers: {}, input, ...(signal ? { signal } : {}) });

const setup = () => {
  const store = makeStore();
  const send: Connector = rtkQueryConnector(api, store.dispatch, routes);
  const kept = () => Object.keys(store.getState()[api.reducerPath].queries).length + Object.keys(store.getState()[api.reducerPath].mutations).length;
  return { store, send, kept };
};

const failure = async (work: Promise<unknown>): Promise<Error & { status?: number }> => work.then(() => { throw new Error('did not fail'); }, (error: Error & { status?: number }) => error);

describe('the RTK Query connector', () => {
  test('runs the site baseQuery and transformResponse, and leaves nothing in the RTK cache', async () => {
    const { send, kept } = setup();
    expect(await send(request('books.list'))).toEqual([{ id: '1', name: 'One' }]);
    expect(seen[0]?.auth).toBe('Bearer example-secret');
    expect(kept()).toBe(0);
  });

  test('a mutation gets the input and is not kept; queryFn runs', async () => {
    const { send, kept } = setup();
    await send(request('books.add', { title: 'Two' }));
    expect(seen[0]).toMatchObject({ method: 'POST', path: '/books', body: '{"title":"Two"}' });
    expect(await send(request('own'))).toEqual({ from: 'queryFn' });
    expect(kept()).toBe(0);
  });

  test('two asks send twice, at once or one after the other, and different inputs do not mix', async () => {
    const { send, kept } = setup();
    await Promise.all([send(request('books.list')), send(request('books.list')), send(request('books.list'))]);
    await send(request('books.list'));
    expect(seen).toHaveLength(4);
    expect(await Promise.all([send(request('echo', { q: 'a' })), send(request('echo', { q: 'b' }))])).toEqual([{ q: 'a' }, { q: 'b' }]);
    expect(kept()).toBe(0);
  });

  test('a request the old side has on its way is not taken for the answer, and its cache entry is left alone', async () => {
    const { store, send } = setup();
    const old = store.dispatch(api.endpoints.listBooks.initiate());
    books = [{ id: '1', title: 'Renamed' }];
    await send(request('books.list'));
    expect(seen).toHaveLength(2);
    expect((await old).data).toHaveLength(1);
    expect(api.endpoints.listBooks.select()(store.getState()).data).toEqual([{ id: '1', name: 'Renamed' }]);
    old.unsubscribe();
  });

  test('an abort while waiting on the old side\'s request sends nothing of its own', async () => {
    const { store, send } = setup();
    const old = store.dispatch(api.endpoints.slow.initiate());
    while (seen.length === 0) await Bun.sleep(5);
    const stop = new AbortController();
    const work = failure(send(request('slow', {}, stop.signal)));
    stop.abort();
    expect((await work).name).toBe('AbortError');
    expect(seen).toHaveLength(1);
    held?.();
    await old;
    old.unsubscribe();
  });

  test('each refusal keeps its status', async () => {
    const { send, kept } = setup();
    for (const status of [401, 403, 404, 500]) expect((await failure(send(request('status', { status })))).status).toBe(status);
    expect((await failure(send(request('html', { as: 502 })))).status).toBe(502);
    expect((await failure(send(request('html', { as: 200 })))).status).toBeUndefined();
    expect((await failure(send(request('timed')))).message).toContain('TIMEOUT_ERROR');
    expect((await failure(send(request('dead')))).message).toContain('FETCH_ERROR');
    expect((await failure(send(request('broken')))).message).toContain('bad shape');
    expect(kept()).toBe(0);
  });

  test('an abort rejects and reaches the request', async () => {
    const { send, kept } = setup();
    for (const name of ['slow', 'slow.write']) {
      seen.length = 0;
      const stop = new AbortController();
      const work = failure(send(request(name, {}, stop.signal)));
      while (seen.length === 0) await Bun.sleep(5);
      stop.abort();
      expect((await work).name).toBe('AbortError');
      await Bun.sleep(20);
      expect(seen[0]?.signal.aborted).toBe(true);
      held?.();
    }
    const before = new AbortController();
    before.abort();
    seen.length = 0;
    expect((await failure(send(request('books.list', {}, before.signal)))).name).toBe('AbortError');
    expect(seen).toHaveLength(0);
    expect(kept()).toBe(0);
  });

  test('a call with no route is sent as written, or by the connector the site gives for the rest', async () => {
    const { store, send } = setup();
    expect(await send(request('not.moved'))).toEqual(books);
    expect((await failure(send({ ...request('not.moved'), url: `${base}/status/418` }))).status).toBe(418);
    const rest = rtkQueryConnector(api, store.dispatch, routes, async () => 'the rest');
    expect(await rest(request('not.moved'))).toBe('the rest');
  });

  test('an RTK mutation on the old side marks a contract call old', async () => {
    let asked = 0;
    const layer = createContractLayer({
      actions: {}, state: {},
      calls: { 'books.list': { purpose: 'Books.', backend: { method: 'GET', path: '/books' }, returns: { type: 'array', items: { type: 'object' } } } },
      client: { call: async () => { asked += 1; return []; } },
    } as never);
    const store = configureStore({
      reducer: combineReducers({ [api.reducerPath]: api.reducer }),
      middleware: get => get().concat(api.middleware, markOld([{ when: api.endpoints.addBook.matchFulfilled, calls: ['books.list'] }], calls => layer.invalidate(calls))),
    });
    const stop = layer.query('books.list').subscribe(() => {});
    await Bun.sleep(5);
    await store.dispatch(api.endpoints.addBook.initiate({ title: 'Two' }));
    await Bun.sleep(5);
    expect(asked).toBe(2);
    stop();
    layer.close();
  });
});

/** A site's RTK Query endpoints for the three calls, routed by name. */
proveConnector('api-rtk-query, nothing moved yet', { make: () => rtkQueryConnector(api, makeStore().dispatch, {}) });

proveConnector('api-rtk-query', {
  make: ({ address }) => {
    const shop = createApi({
      baseQuery: fetchBaseQuery({ baseUrl: address }),
      endpoints: build => ({
        list: build.query<unknown, { search: string; page: number }>({ query: params => ({ url: '/books', params }) }),
        get: build.query<unknown, { id: string }>({ query: ({ id }) => `/books/${encodeURIComponent(id)}` }),
        add: build.mutation<unknown, { shelf: string; title: string; copies: number }>({ query: ({ shelf, ...body }) => ({ url: `/shelves/${encodeURIComponent(shelf)}/books`, method: 'POST', body }) }),
      }),
    });
    const store = configureStore({ reducer: { [shop.reducerPath]: shop.reducer }, middleware: defaults => defaults().concat(shop.middleware) });
    return rtkQueryConnector(shop, store.dispatch, { 'books.list': { query: 'list' }, 'books.get': { query: 'get' }, 'books.add': { mutation: 'add' } });
  },
});
