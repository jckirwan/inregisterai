import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import axios from 'axios';
import { createPinia, defineStore, setActivePinia } from 'pinia';
import { vueConnector } from '../../../../recipes/api-vue/connector.ts';
import type { Fetcher } from '../../../../recipes/api-vue/connector.ts';
import type { Connector, ConnectorRequest } from '../../src/contract/connector.ts';
import { backend } from './vue-backend.ts';

const server = backend();
afterAll(() => server.stop());

const request = (path: string, input: Record<string, unknown> = {}, more: Partial<ConnectorRequest> = {}): ConnectorRequest => ({
  name: 'books.list',
  method: 'GET',
  url: `${server.base}${path}`,
  headers: {},
  input,
  ...more,
});
const post = (): ConnectorRequest => request('/books', { title: 'Emma' }, { name: 'books.add', method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Emma' }) });

/** The plain client's way: fetch the address, refuse with a status, give the parsed body. */
async function plain(sent: ConnectorRequest): Promise<unknown> {
  const response = await fetch(sent.url, { method: sent.method, headers: sent.headers, ...(sent.body === undefined ? {} : { body: sent.body }) });
  if (!response.ok) throw Object.assign(new Error('refused'), { status: response.status });
  return response.json();
}

/** A site's Pinia store: it has its own action, and the request underneath it. The recipe is given the request. */
const http = axios.create({ adapter: 'fetch' });
const booksRequest = async (input: Readonly<Record<string, unknown>>, { signal }: { signal: AbortSignal | undefined }): Promise<unknown> =>
  (await http.get(`${server.base}${String(input['path'] ?? '/books')}`, { params: { q: input['q'] }, ...(signal === undefined ? {} : { signal }) })).data;
const useBooks = defineStore('books', {
  state: () => ({ rows: null as unknown }),
  actions: {
    async load(q: string) {
      this.rows ??= await booksRequest({ q }, { signal: undefined });
      return this.rows;
    },
  },
});

/** Stands in for an ofetch instance: it throws the way ofetch's FetchError reads, `statusCode` and `response.status`. */
const options: Parameters<Fetcher>[1][] = [];
const fetcher: Fetcher = async (url, init) => {
  options.push(init);
  const response = await fetch(url, init);
  if (!response.ok) throw Object.assign(new Error(`[${init.method}] ${url}: ${response.status}`), { statusCode: response.status, response });
  return response.json();
};

const byFetcher: Connector = vueConnector({ fetcher });
const byStore: Connector = vueConnector({ calls: { 'books.list': booksRequest } });

describe('the Vue connector: an ofetch instance', () => {
  test('a read and a write give what the plain client gives, and the input arrives once', async () => {
    expect(await byFetcher(request('/books?q=a', { q: 'a' }))).toEqual(await plain(request('/books?q=a')));
    server.seen.length = 0;
    expect(await byFetcher(post())).toEqual({ path: '/books', q: '', sent: { title: 'Emma' } });
    expect(server.seen).toEqual([{ method: 'POST', path: '/books', search: '', body: '{"title":"Emma"}', type: 'application/json' }]);
  });

  test('it asks for no retry and no base address of its own', async () => {
    options.length = 0;
    await byFetcher(request('/books'));
    expect(options[0]).toMatchObject({ retry: 0, baseURL: '' });
  });

  test('each refusal has its status', async () => {
    for (const status of [400, 401, 403, 404, 500]) {
      await expect(byFetcher(request(`/refuse/${status}`))).rejects.toMatchObject({ status });
    }
  });

  test('a network failure rejects with no status', async () => {
    const lost = await byFetcher({ ...request('/'), url: 'http://localhost:1/' }).then(() => undefined, (error: unknown) => error);
    expect(lost).toBeInstanceOf(Error);
    expect((lost as { status?: unknown }).status).toBeUndefined();
  });
});

describe('the Vue connector: the request under a store action', () => {
  test('the answer equals the plain one, and the store keeps none of it', async () => {
    setActivePinia(createPinia());
    const books = useBooks();
    expect(await byStore(request('/books?q=a', { q: 'a' }))).toEqual(await plain(request('/books?q=a')));
    expect(books.rows).toBeNull();
  });

  test('two asks send twice, and two at once do not mix', async () => {
    server.seen.length = 0;
    const answers = await Promise.all(['first', 'second', 'second'].map(q => byStore(request('/books', { q }))));
    expect(answers.map(answer => (answer as { q: string }).q)).toEqual(['first', 'second', 'second']);
    expect(server.seen).toHaveLength(3);
  });

  test('an axios refusal gives its status', async () => {
    for (const status of [401, 404, 500]) {
      await expect(byStore(request('/books', { path: `/refuse/${status}` }))).rejects.toMatchObject({ status });
    }
  });

  test('a call nothing sends is named', async () => {
    await expect(byStore(request('/books', {}, { name: 'books.gone' }))).rejects.toThrow('books.gone');
  });

  test('a name every object has is not taken for a mapped call', async () => {
    await expect(byStore(request('/books', {}, { name: 'constructor' }))).rejects.toThrow('Nothing here sends');
  });
});

describe('the Vue connector: abort', () => {
  const abortsAt = async (send: Connector, mark: string): Promise<void> => {
    const stop = new AbortController();
    server.aborted.length = 0;
    const sent = send(request(`/slow?m=${mark}`, { path: `/slow?m=${mark}` }, { signal: stop.signal }));
    const out = sent.then(() => 'answered', () => 'rejected');
    await Bun.sleep(30);
    stop.abort();
    expect(await out).toBe('rejected');
    await Bun.sleep(30);
    expect(server.aborted).toHaveLength(1);
    server.release();
  };

  test('reaches the request through an ofetch instance', () => abortsAt(byFetcher, 'f'));
  test('reaches the request through a site function', () => abortsAt(byStore, 's'));

  test('rejects even when the site function takes no notice of it', async () => {
    const stop = new AbortController();
    const deaf = vueConnector({ calls: { 'books.list': () => new Promise(() => undefined) } });
    const sent = deaf(request('/books', {}, { signal: stop.signal }));
    stop.abort();
    await expect(sent).rejects.toThrow();
  });

  test('sends nothing when already aborted', async () => {
    server.seen.length = 0;
    const stop = new AbortController();
    stop.abort();
    await expect(byFetcher(request('/books', {}, { signal: stop.signal }))).rejects.toThrow();
    expect(server.seen).toEqual([]);
  });
});

interface Report {
  readonly server: { readonly html: string; readonly asked: number; readonly listening: number };
  readonly mounted: Record<string, unknown>;
  readonly errors: readonly string[];
}

describe('the Vue composables, mounted with real Vue and Pinia', () => {
  let report: Report;

  beforeAll(() => {
    const run = (mode: string): Record<string, unknown> => {
      const done = Bun.spawnSync(['bun', join(import.meta.dir, 'vue.dom.ts'), mode], { stdout: 'pipe', stderr: 'pipe' });
      expect(done.stderr.toString()).not.toContain('error:');
      return JSON.parse(done.stdout.toString().trim().split('\n').at(-1) ?? '{}') as Record<string, unknown>;
    };
    const page = run('mounted');
    report = { server: run('server') as unknown as Report['server'], mounted: page, errors: page['errors'] as string[] };
  }, 60_000);

  test('nothing is thrown or warned', () => expect(report.errors).toEqual([]));

  test('server rendering draws pending, fetches nothing and listens to nothing', () => {
    expect(report.server).toEqual({ html: '<p>pending:pending</p>', asked: 0, listening: 0 });
  });

  test('a mounted component shows the answer, which is the cache object itself', () => {
    expect(report.mounted['first']).toEqual({ text: 'ready:a', sameObject: true, asked: ['a'] });
  });

  test('a new input from Pinia UI state asks again, and only then', () => {
    expect(report.mounted['changed']).toEqual({ text: 'ready:b', asked: ['a', 'b'], listening: 1 });
    expect(report.mounted['unchanged']).toEqual({ asked: ['a', 'b'] });
  });

  test('the input handed to the cache is a copy, so editing the form does not edit the question asked', () => {
    expect(report.mounted['copied']).toBe(true);
  });

  test('unmounting while a call is out stops listening, and the late answer draws nothing', () => {
    expect(report.mounted['unmounted']).toEqual({ listeningBefore: 1, listeningAfter: 0, drawsAfter: 0, scope: 0 });
  });

  test('useName answers pending, activates the owner from the mount, and answers ready', () => {
    expect(report.mounted['named']).toEqual({ neededBeforeMount: 0, seen: ['pending', 'ready'], needed: 1, afterUnmount: 0 });
  });
});
