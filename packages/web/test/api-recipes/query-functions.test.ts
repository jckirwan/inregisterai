import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { QueryClient, QueryObserver, MutationObserver } from '@tanstack/query-core';
import type { Call } from '@inregister/definition';
import { functionsConnector } from '../../../../recipes/api-query-functions/connector.ts';
import type { SiteFunction } from '../../../../recipes/api-query-functions/connector.ts';
import type { Connector } from '../../src/contract/connector.ts';
import { createContractLayer } from '../../src/contract/layer.ts';
import { CALLS, plainClient, refusal, startBooks } from './books-server.ts';
import { proveConnector } from './conformance.ts';

/** A refusal the way many sites throw one. */
class HttpError extends Error {
  constructor(readonly info: { code: number }) {
    super('refused');
  }
}

let books: ReturnType<typeof startBooks>;
let plain: Awaited<ReturnType<typeof plainClient>>;

beforeAll(async () => {
  books = startBooks();
  plain = await plainClient(books.url);
});
afterAll(() => books.stop());

// The site's own code, as it is before anything moves.
async function http(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(`${books.url}${path}`, init);
  if (!response.ok) throw new HttpError({ code: response.status });
  return response.json();
}
const bookQuery = (id: string) => ({ queryKey: ['books', id] as const, queryFn: ({ signal }: { signal?: AbortSignal }) => http(`/books/${encodeURIComponent(id)}`, signal === undefined ? {} : { signal }) });
const addBook = (input: { title: string }) => http('/books', { method: 'POST', body: JSON.stringify(input) });

const functions: Record<string, SiteFunction> = {
  'books.get': (input, { signal }) => bookQuery(String(input['id'])).queryFn(signal === undefined ? {} : { signal }),
  'books.add': input => addBook({ title: String(input['title']) }),
  'books.refused': input => http(`/refused/${String(input['status'])}`),
  'books.slow': (_input, { signal }) => http('/slow', signal === undefined ? {} : { signal }),
};
const statusOf = (error: unknown): number | undefined => (error instanceof HttpError ? error.info.code : undefined);
const connector: Connector = functionsConnector(functions, { statusOf });

describe('api-query-functions', () => {
  test('the function the site wrote for TanStack Query and the plain client give the same answer', async () => {
    const client = new QueryClient();
    const theirs = await client.fetchQuery(bookQuery('a/b'));
    expect(await connector(plain.request('books.get', { id: 'a/b' }))).toEqual(theirs as object);
    expect(await connector(plain.request('books.get', { id: 'a/b' }))).toEqual((await plain.client.call('books.get', { id: 'a/b' })) as object);
    const mutation = new MutationObserver(client, { mutationFn: addBook });
    expect(await connector(plain.request('books.add', { title: 'Emma' }))).toEqual((await mutation.mutate({ title: 'Emma' })) as object);
    expect(books.seen.at(-1)?.body).toBe('{"title":"Emma"}');
    client.clear();
  });

  test('a call with no function yet is sent as the plain client sends it', async () => {
    expect(await connector(plain.request('books.list', { q: 'a b', tag: ['x', 'y'] }))).toEqual((await plain.client.call('books.list', { q: 'a b', tag: ['x', 'y'] })) as object);
    expect((await refusal(functionsConnector({})(plain.request('books.refused', { status: 404 })))).status).toBe(404);
  });

  test('each refusal has its status, wherever the site puts it', async () => {
    for (const status of [400, 401, 403, 404, 409, 500]) expect((await refusal(connector(plain.request('books.refused', { status })))).status).toBe(status);
    for (const thrown of [{ status: 418 }, { response: { status: 418 } }]) {
      const usual = functionsConnector({ 'books.get': () => Promise.reject(thrown) });
      expect((await refusal(usual(plain.request('books.get', { id: '1' })))).status).toBe(418);
    }
  });

  test('a network failure rejects with no status', async () => {
    const down = functionsConnector({ 'books.get': () => fetch('http://127.0.0.1:1') });
    expect((await refusal(down(plain.request('books.get', { id: '1' })))).status).toBeUndefined();
  });

  test('abort reaches the site’s request', async () => {
    const stop = new AbortController();
    const before = books.aborts();
    setTimeout(() => stop.abort(), 50);
    await refusal(connector(plain.request('books.slow', {}, stop.signal)));
    for (let turn = 0; turn < 50 && books.aborts() === before; turn += 1) await Bun.sleep(10);
    expect(books.aborts()).toBe(before + 1);
  });

  test('abort rejects even when the function takes no signal, and a call already withdrawn is not sent', async () => {
    let ran = 0;
    const deaf = functionsConnector({ 'books.slow': () => ((ran += 1), new Promise(() => {})) });
    const stop = new AbortController();
    setTimeout(() => stop.abort(), 10);
    await refusal(deaf(plain.request('books.slow', {}, stop.signal)));
    await refusal(deaf(plain.request('books.slow', {}, stop.signal)));
    expect(ran).toBe(1);
  });
});

describe('moving one call at a time, with TanStack Query still in place', () => {
  const until = async (done: () => boolean): Promise<void> => {
    for (let turn = 0; turn < 100 && !done(); turn += 1) await Bun.sleep(5);
    expect(done()).toBe(true);
  };

  test('a moved call lives in the contract’s cache, and each side can tell the other its data is old', async () => {
    const asked: string[] = [];
    const layer = createContractLayer({
      client: { call: (name: string, input?: unknown) => (asked.push(name), connector(plain.request(name as keyof typeof CALLS, input as Record<string, unknown>))) },
      state: {},
      calls: CALLS as unknown as Record<string, Call>,
      actions: { 'app.add': { purpose: 'Adds.', call: 'books.add' } as never },
      keepAs: 'query-functions',
    });
    // Not moved yet: still a TanStack query.
    const theirs = new QueryClient();
    let fetched = 0;
    const unmoved = new QueryObserver(theirs, { queryKey: ['shelves'], queryFn: async () => ((fetched += 1), 'shelf') });
    const stopTheirs = unmoved.subscribe(() => {});
    const moved = layer.query('books.get', { id: '7' });
    const stopOurs = moved.subscribe(() => {});
    await until(() => moved.get().status === 'ready' && fetched === 1);
    expect(moved.get().value).toEqual({ id: '7' });

    // Their invalidation still works for what has not moved, and leaves the moved call alone.
    await theirs.invalidateQueries({ queryKey: ['shelves'] });
    expect(fetched).toBe(2);
    expect(asked).toEqual(['books.get']);

    // A moved action tells their cache.
    const stopOutcomes = layer.onOutcome(outcome => {
      if (outcome.status === 'done' && outcome.action === 'app.add') void theirs.invalidateQueries({ queryKey: ['shelves'] });
    });
    expect((await layer.run({ action: 'app.add', args: { title: 'Emma' } })).status).toBe('done');
    await until(() => fetched === 3);

    // A write that has not moved tells ours.
    await new MutationObserver(theirs, { mutationFn: addBook, onSuccess: () => layer.invalidate(['books.get']) }).mutate({ title: 'Emma' });
    await until(() => asked.filter(name => name === 'books.get').length === 2);

    stopOutcomes();
    stopTheirs();
    stopOurs();
    theirs.clear();
    layer.close();
  });
});

describe('moving one call at a time, with SWR still in place', () => {
  test('mutate still works for calls not moved, and layer.invalidate for those moved', () => {
    const run = Bun.spawnSync(['bun', join(import.meta.dir, 'query-functions-swr.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
    expect(run.stderr.toString()).not.toContain('error:');
    expect(JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}')).toEqual({ first: [1, 1], mutated: [2, 1], invalidated: [2, 2], shown: 'shelf 2 / book 2' });
  }, 60_000);
});

/** A site's own query functions for the three calls: they read the input, hand on the signal and throw their own error. */
proveConnector('api-query-functions, nothing moved yet', { make: () => functionsConnector({}) });

proveConnector('api-query-functions', {
  make: ({ address }) => {
    const ask = async (path: string, signal: AbortSignal | undefined, init: RequestInit = {}): Promise<unknown> => {
      const response = await fetch(`${address}${path}`, { ...init, ...(signal === undefined ? {} : { signal }) });
      if (!response.ok) throw new HttpError({ code: response.status });
      return response.status === 204 ? {} : response.json();
    };
    return functionsConnector(
      {
        'books.list': (input, { signal }) => ask(`/books?${new URLSearchParams({ search: String(input['search']), page: String(input['page']) }).toString()}`, signal),
        'books.get': (input, { signal }) => ask(`/books/${encodeURIComponent(String(input['id']))}`, signal),
        'books.add': (input, { signal }) => ask(`/shelves/${encodeURIComponent(String(input['shelf']))}/books`, signal, { method: 'POST', body: JSON.stringify({ title: input['title'], copies: input['copies'] }) }),
      },
      { statusOf: error => (error instanceof HttpError ? error.info.code : undefined) },
    );
  },
});
