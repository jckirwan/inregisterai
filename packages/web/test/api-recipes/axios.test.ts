import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import axios, { AxiosError } from 'axios';
import { axiosConnector } from '../../../../recipes/api-axios/connector.ts';
import type { Connector } from '../../src/contract/connector.ts';
import { plainClient, refusal, startBooks } from './books-server.ts';

let books: ReturnType<typeof startBooks>;
let plain: Awaited<ReturnType<typeof plainClient>>;
let local: Awaited<ReturnType<typeof plainClient>>;

beforeAll(async () => {
  books = startBooks();
  plain = await plainClient(books.url);
  // A site whose base address is on the axios instance gives the contract client none.
  local = await plainClient('');
});
afterAll(() => books.stop());

const last = () => books.seen.at(-1);

describe('api-axios sends what the plain client sends', () => {
  test('the answer equals the plain client’s, and input arrives, for reading and writing', async () => {
    const connector: Connector = axiosConnector(axios.create({ baseURL: books.url }));
    for (const [name, input] of [['books.list', { q: 'a b&c=%25 ü', tag: ['x', 'y'] }], ['books.get', { id: 'a/b c' }], ['books.add', { title: 'Emma' }]] as const) {
      const theirs = await plain.client.call(name, input);
      const target = last()?.target;
      expect(await connector(local.request(name, input))).toEqual(theirs as object);
      expect(last()?.target).toBe(target as string);
    }
    expect(last()?.body).toBe('{"title":"Emma"}');
    expect(last()?.headers['content-type']).toStartWith('application/json');
  });

  test('the base address is added once, whether the url has it, lacks it or is whole', async () => {
    const api = axios.create({ baseURL: `${books.url}/api/` });
    const connector = axiosConnector(api);
    for (const request of [local.request('books.list'), (await plainClient(`${books.url}/api`)).request('books.list')]) {
      await connector(request);
      expect(last()?.target).toBe('/api/books');
    }
    const relative = axiosConnector(axios.create({ baseURL: '/api', adapter: 'fetch', allowAbsoluteUrls: false }));
    // Whole addresses are sent as they are, even by an instance that would put its base in front of them.
    await relative(plain.request('books.list'));
    expect(last()?.target).toBe('/books');
    const seen: string[] = [];
    const watched = axios.create({ baseURL: '/api', adapter: async config => (seen.push(axios.getUri(config)), { data: {}, status: 200, statusText: 'OK', headers: {}, config }) });
    await axiosConnector(watched)((await plainClient('/api')).request('books.list'));
    await axiosConnector(watched)(local.request('books.list'));
    expect(seen).toEqual(['/api/books', '/api/books']);
  });

  test('the site’s own params serializer writes the query, from values encoded once', async () => {
    const given: unknown[] = [];
    const api = axios.create({
      baseURL: books.url,
      paramsSerializer: {
        serialize: params => {
          given.push(params);
          return Object.entries(params as Record<string, string | string[]>).map(([key, value]) => `${key}=${encodeURIComponent([value].flat().join('|'))}`).join('&');
        },
      },
    });
    await axiosConnector(api)(local.request('books.list', { q: 'a%20b', tag: ['x'] }));
    expect(given.at(-1)).toEqual({ q: 'a%20b', tag: ['x'] });
    expect(last()?.target).toBe('/books?q=a%2520b&tag=x');
  });

  test('interceptors run, and a refresh that sends the call again is the answer', async () => {
    const api = axios.create({ baseURL: books.url });
    let token = 'old';
    api.interceptors.request.use(config => {
      config.headers.set('authorization', token);
      return config;
    });
    let refreshes = 0;
    api.interceptors.response.use(undefined, async (error: AxiosError) => {
      if (error.response?.status !== 401 || token === 'new' || error.config === undefined) throw error;
      refreshes += 1;
      token = 'new';
      return api.request({ ...error.config, url: '/books' });
    });
    expect(await axiosConnector(api)(local.request('books.refused', { status: 401 }))).toEqual({ query: '', token: 'new', from: '/books' });
    expect(refreshes).toBe(1);
  });

  test('an interceptor that already unwraps the answer is said so', async () => {
    const api = axios.create({ baseURL: books.url });
    api.interceptors.response.use(response => response.data as never);
    expect(await axiosConnector(api, { unwrapped: true })(local.request('books.get', { id: '1' }))).toEqual({ id: '1' });
  });
});

describe('api-axios refusals, aborts and failures', () => {
  test('each refusal has its status, whatever the instance calls a success', async () => {
    for (const api of [axios.create({ baseURL: books.url }), axios.create({ baseURL: books.url, validateStatus: () => true })]) {
      for (const status of [400, 401, 403, 404, 409, 500]) {
        const error = await refusal(axiosConnector(api)(local.request('books.refused', { status })));
        expect(error.status).toBe(status);
      }
    }
  });

  test('an interceptor that rejects with the body, or swallows the error, still gives the status', async () => {
    const reshaped = axios.create({ baseURL: books.url });
    reshaped.interceptors.response.use(undefined, (error: AxiosError) => Promise.reject(error.response?.data));
    expect((await refusal(axiosConnector(reshaped)(local.request('books.refused', { status: 422 })))).status).toBe(422);
    const swallowed = axios.create({ baseURL: books.url });
    swallowed.interceptors.response.use(undefined, (error: AxiosError) => Promise.resolve(error.response as never));
    expect((await refusal(axiosConnector(swallowed)(local.request('books.refused', { status: 403 })))).status).toBe(403);
  });

  test('abort reaches the request', async () => {
    const stop = new AbortController();
    const before = books.aborts();
    const asked = axiosConnector(axios.create({ baseURL: books.url }))(local.request('books.slow', {}, stop.signal));
    setTimeout(() => stop.abort(), 50);
    const error = await refusal(asked);
    expect(error.status).toBeUndefined();
    for (let turn = 0; turn < 50 && books.aborts() === before; turn += 1) await Bun.sleep(10);
    expect(books.aborts()).toBe(before + 1);
  });

  test('a network failure rejects with no status', async () => {
    const error = await refusal(axiosConnector(axios.create({ baseURL: 'http://127.0.0.1:1' }))(local.request('books.list')));
    expect(error).toBeInstanceOf(AxiosError);
    expect(error.status).toBeUndefined();
  });

  test('two asks send twice, and two calls at once do not mix', async () => {
    const connector = axiosConnector(axios.create({ baseURL: books.url }));
    const before = books.seen.length;
    await connector(local.request('books.get', { id: '1' }));
    await connector(local.request('books.get', { id: '1' }));
    expect(books.seen.length).toBe(before + 2);
    expect(await Promise.all(['2', '3'].map(id => connector(local.request('books.get', { id }))))).toEqual([{ id: '2' }, { id: '3' }]);
  });

  test('the instance’s XSRF cookie and header are used in a browser', async () => {
    // Its own process: axios decides it is in a browser once, when it is first imported.
    // Not spawnSync: the backend it asks is served by this process.
    const run = Bun.spawn(['bun', join(import.meta.dir, 'axios-xsrf.browser.ts'), books.url], { stdout: 'pipe', stderr: 'pipe' });
    const [out, errors, code] = await Promise.all([new Response(run.stdout).text(), new Response(run.stderr).text(), run.exited]);
    expect(errors).toBe('');
    expect(code).toBe(0);
    expect(out.trim()).toBe('sent');
    expect(last()?.headers['x-site-xsrf']).toBe('example-secret');
  });

});
