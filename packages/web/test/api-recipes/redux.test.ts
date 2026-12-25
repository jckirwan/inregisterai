import { afterAll, beforeEach, describe, expect, test } from 'bun:test';
import { configureStore, createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { Connector, ConnectorRequest } from '../../src/contract/connector.ts';
import { createContractLayer } from '../../src/contract/layer.ts';
import { reduxApiConnector } from '../../../../recipes/api-redux/connector.ts';
import { markOld } from '../../../../recipes/api-redux/mark-old.ts';
import { proveConnector } from './conformance.ts';

interface Seen { method: string; path: string; auth: string | null; body: string; signal: AbortSignal }
const seen: Seen[] = [];

const server = Bun.serve({
  port: 0,
  async fetch(request) {
    const url = new URL(request.url);
    seen.push({ method: request.method, path: url.pathname, auth: request.headers.get('authorization'), body: await request.text(), signal: request.signal });
    if (url.pathname === '/slow') await Bun.sleep(100);
    if (url.pathname.startsWith('/status/')) return Response.json({}, { status: Number(url.pathname.slice(8)) });
    if (url.pathname.startsWith('/echo/')) {
      const q = url.pathname.slice(6);
      await Bun.sleep(q === 'a' ? 30 : 5);
      return Response.json({ q });
    }
    return Response.json([{ id: '1', title: 'One' }]);
  },
});
const base = `http://localhost:${server.port}`;
afterAll(() => server.stop(true));
beforeEach(() => { seen.length = 0; });

/** The site's own API functions, with its token read from its store. Three ways a site's function refuses. */
const session = createSlice({ name: 'session', initialState: { token: 'example-secret' }, reducers: {} });
const store = configureStore({ reducer: { session: session.reducer } });
async function get(path: string, signal?: AbortSignal, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(`${base}${path}`, { ...init, headers: { authorization: `Bearer ${store.getState().session.token}` }, ...(signal ? { signal } : {}) });
  if (!response.ok) throw Object.assign(new Error('refused'), { response: { status: response.status } });
  return response.json();
}
const getBooks = (signal?: AbortSignal): Promise<unknown> => get('/books', signal);
const addBook = (title: string): Promise<unknown> => get('/books', undefined, { method: 'POST', body: JSON.stringify({ title }) });

const functions = {
  'books.list': (_input: Readonly<Record<string, unknown>>, { signal }: { signal?: AbortSignal }) => getBooks(signal),
  'books.add': (input: Readonly<Record<string, unknown>>) => addBook(String(input['title'])),
  echo: (input: Readonly<Record<string, unknown>>) => get(`/echo/${String(input['q'])}`),
  status: (input: Readonly<Record<string, unknown>>) => get(`/status/${String(input['status'])}`),
  'status.plain': () => Promise.reject({ status: 409, message: 'taken' }),
  'status.code': () => Promise.reject(Object.assign(new Error('no'), { statusCode: 422 })),
  dead: () => fetch('http://localhost:1/nothing'),
  slow: (_input: Readonly<Record<string, unknown>>, { signal }: { signal?: AbortSignal }) => get('/slow', signal),
  deaf: () => get('/slow'),
};

const send: Connector = reduxApiConnector(functions);
const request = (name: string, input: Record<string, unknown> = {}, signal?: AbortSignal): ConnectorRequest => ({ name, method: 'GET', url: `${base}/books`, headers: {}, input, ...(signal ? { signal } : {}) });
const failure = async (work: Promise<unknown>): Promise<Error & { status?: number }> => work.then(() => { throw new Error('did not fail'); }, (error: Error & { status?: number }) => error);

describe('the connector for a site\'s own API functions', () => {
  test('gives the same answer as the thunk the site has, with the site\'s own headers', async () => {
    const loadBooks = createAsyncThunk('books/load', (_: void, { signal }) => getBooks(signal));
    const thunked = await store.dispatch(loadBooks()).unwrap();
    const handWritten = (): Promise<unknown> => getBooks();
    expect(await send(request('books.list'))).toEqual(thunked);
    expect(await send(request('books.list'))).toEqual(await handWritten());
    expect(seen.every(one => one.auth === 'Bearer example-secret')).toBe(true);
  });

  test('input arrives, two asks send twice, and two calls at once do not mix', async () => {
    await send(request('books.add', { title: 'Two' }));
    expect(seen[0]).toMatchObject({ method: 'POST', body: '{"title":"Two"}' });
    seen.length = 0;
    await Promise.all([send(request('books.list')), send(request('books.list'))]);
    expect(seen).toHaveLength(2);
    expect(await Promise.all([send(request('echo', { q: 'a' })), send(request('echo', { q: 'b' }))])).toEqual([{ q: 'a' }, { q: 'b' }]);
  });

  test('each refusal gets a numeric status, and a network failure has none', async () => {
    for (const status of [401, 404, 500]) expect((await failure(send(request('status', { status })))).status).toBe(status);
    expect((await failure(send(request('status.plain')))).status).toBe(409);
    expect((await failure(send(request('status.code')))).status).toBe(422);
    expect((await failure(send(request('dead')))).status).toBeUndefined();
  });

  test('an abort reaches the request, and rejects even when the function takes no signal', async () => {
    for (const name of ['slow', 'deaf']) {
      seen.length = 0;
      const stop = new AbortController();
      const work = failure(send(request(name, {}, stop.signal)));
      while (seen.length === 0) await Bun.sleep(5);
      stop.abort();
      expect((await work).name).toBe('AbortError');
      await Bun.sleep(20);
      expect(seen[0]?.signal.aborted).toBe(name === 'slow');
    }
    seen.length = 0;
    const before = new AbortController();
    before.abort();
    expect((await failure(send(request('books.list', {}, before.signal)))).name).toBe('AbortError');
    expect(seen).toHaveLength(0);
  });

  test('a call with no function is sent as written', async () => {
    expect(await send(request('not.moved'))).toEqual([{ id: '1', title: 'One' }]);
    expect((await failure(send({ ...request('not.moved'), url: `${base}/status/418` }))).status).toBe(418);
  });

  test('a thunk on the old side marks a contract call old', async () => {
    let asked = 0;
    const layer = createContractLayer({
      actions: {}, state: {},
      calls: { 'books.list': { purpose: 'Books.', backend: { method: 'GET', path: '/books' }, returns: { type: 'array', items: { type: 'object' } } } },
      client: { call: async () => { asked += 1; return []; } },
    } as never);
    const save = createAsyncThunk('books/save', (title: string) => addBook(title));
    const old = configureStore({
      reducer: { session: session.reducer },
      middleware: defaults => defaults().concat(markOld([{ when: save.fulfilled.match, calls: ['books.list'] }], calls => layer.invalidate(calls))),
    });
    const stop = layer.query('books.list').subscribe(() => {});
    await Bun.sleep(5);
    await old.dispatch(save('Two'));
    await Bun.sleep(5);
    expect(asked).toBe(2);
    stop();
    layer.close();
  });
});

/** The API functions a site's thunks would call, for the three calls. They refuse as an axios error does. */
proveConnector('api-redux, nothing moved yet', { make: () => reduxApiConnector({}) });

proveConnector('api-redux', {
  make: ({ address }) => {
    const ask = async (path: string, signal: AbortSignal | undefined, init: RequestInit = {}): Promise<unknown> => {
      const response = await fetch(`${address}${path}`, { ...init, ...(signal === undefined ? {} : { signal }) });
      if (!response.ok) throw Object.assign(new Error('refused'), { response: { status: response.status } });
      return response.status === 204 ? {} : response.json();
    };
    return reduxApiConnector({
      'books.list': (input, { signal }) => ask(`/books?${new URLSearchParams({ search: String(input['search']), page: String(input['page']) }).toString()}`, signal),
      'books.get': (input, { signal }) => ask(`/books/${encodeURIComponent(String(input['id']))}`, signal),
      'books.add': (input, { signal }) => ask(`/shelves/${encodeURIComponent(String(input['shelf']))}/books`, signal, { method: 'POST', body: JSON.stringify({ title: input['title'], copies: input['copies'] }) }),
    });
  },
});
