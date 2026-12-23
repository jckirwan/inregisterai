/**
 * The `api-laravel` recipe. No PHP runs here: a small local server answers as Laravel's public docs describe (Sanctum's
 * csrf-cookie, XSRF-TOKEN, 401/403/419/422/429, resource and paginator JSON), and reads a query the way PHP does.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { laravelConnector, fieldErrors, LaravelError } from '../../../../recipes/api-laravel/connector.ts';
import type { LaravelOptions } from '../../../../recipes/api-laravel/connector.ts';
import { pagedRows } from '../../../../recipes/api-laravel/maps.ts';
import { check } from '../../../check/src/index.ts';
import { applyOverlay } from '../../../check/src/index.ts';
import type { Overlay } from '../../../check/src/index.ts';
import { contractFiles } from '../../../generate/src/contract.ts';
import type { Connector, ConnectorRequest } from '../../src/contract/connector.ts';
import { createContractLayer } from '../../src/contract/layer.ts';
import { pagedDefinition } from '../paged-definition.ts';

/** How PHP reads a query: brackets make arrays, and a plain name said twice keeps only the last. */
function phpQuery(search: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, value] of new URLSearchParams(search)) {
    const keys = [name.split('[')[0] as string, ...[...name.matchAll(/\[([^\]]*)\]/g)].map(found => found[1] as string)];
    let at = out;
    keys.forEach((key, index) => {
      const own = key === '' ? String(Object.keys(at).length) : key;
      if (index === keys.length - 1) at[own] = value;
      else at = (at[own] ??= {}) as Record<string, unknown>;
    });
  }
  return out;
}

const BOOKS = Array.from({ length: 23 }, (_, index) => ({ id: index + 1, title: `Book ${index + 1}`, subtitle: null }));
const seen: { method: string; path: string; search: string; headers: Headers; body: string }[] = [];
let token = 'example/token=';
let cookieAsks = 0;
let server: ReturnType<typeof Bun.serve>;
let base: string;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === '/sanctum/csrf-cookie') {
        cookieAsks += 1;
        return new Response(null, { status: 204, headers: { 'set-cookie': `XSRF-TOKEN=${encodeURIComponent(token)}; Path=/` } });
      }
      seen.push({ method: request.method, path: url.pathname, search: url.search, headers: request.headers, body: await request.text() });
      const no = (status: number, message: string, more: object = {}, headers: Record<string, string> = {}): Response => Response.json({ message, ...more }, { status, headers });
      if (request.method !== 'GET' && request.headers.get('x-xsrf-token') !== token) return no(419, 'CSRF token mismatch.');
      if (url.pathname === '/api/401') return no(401, 'Unauthenticated.');
      if (url.pathname === '/api/403') return no(403, 'This action is unauthorized.');
      if (url.pathname === '/api/419') return no(419, 'CSRF token mismatch.');
      if (url.pathname === '/api/429') return no(429, 'Too Many Attempts.', {}, { 'retry-after': '30' });
      if (url.pathname === '/api/updates') return no(422, 'The email field is required. (and 1 more error)', { errors: { email: ['The email field is required.'], 'tags.0': ['The tags.0 field must be a string.'] } });
      if (url.pathname === '/api/gone') return new Response(null, { status: 204 });
      if (url.pathname === '/api/slow') await Bun.sleep(2000);
      const query = phpQuery(url.search);
      const size = Number(query['per_page'] ?? 10);
      const page = Number(query['page'] ?? 1);
      const data = BOOKS.slice((page - 1) * size, page * size);
      const last = Math.max(1, Math.ceil(BOOKS.length / size));
      return Response.json({
        data,
        links: { first: `${base}${url.pathname}?page=1`, last: `${base}${url.pathname}?page=${last}`, prev: null, next: null },
        meta: { current_page: page, from: 1, last_page: last, links: [{ url: null, label: '&laquo; Previous', active: false }], path: `${base}${url.pathname}`, per_page: size, to: data.length, total: BOOKS.length },
      });
    },
  });
  base = `http://localhost:${server.port}`;
});
afterAll(() => server.stop(true));
beforeEach(() => {
  seen.length = 0;
  cookieAsks = 0;
  token = 'example/token=';
});

/** A browser's cookies, as far as this needs them. */
function browser() {
  let cookies = '';
  return {
    origin: base,
    cookies: (): string => cookies,
    fetch: (async (url: string, init?: RequestInit) => {
      const response = await fetch(url, init);
      const set = response.headers.get('set-cookie');
      if (set !== null) cookies = set.split(';')[0] as string;
      return response;
    }) as typeof fetch,
  };
}

const request = (path: string, change: Partial<ConnectorRequest> = {}): ConnectorRequest => ({ name: 'a.call', method: 'GET', url: `${base}${path}`, headers: {}, input: {}, ...change });
const post = (path: string, change: Partial<ConnectorRequest> = {}): ConnectorRequest => request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"email":""}', input: { email: '' }, ...change });
const refusal = async (asked: Promise<unknown>): Promise<LaravelError> => {
  const error = await asked.then(
    () => undefined,
    (thrown: unknown) => thrown,
  );
  if (!(error instanceof LaravelError)) throw new Error(`Expected a LaravelError, got ${String(error)}`);
  return error;
};

/** The sample's paged list, wired to a Laravel API: the calls return Laravel's own shape and a map turns it. */
function laravelDefinition() {
  const sample = structuredClone(pagedDefinition()) as unknown as Record<string, any>;
  const call = sample.contract.calls['books.search'];
  const returns = {
    type: 'object',
    properties: {
      data: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' }, title: { type: 'string' } }, required: ['id', 'title'], values: {} } },
      links: {},
      meta: { type: 'object', properties: { total: { type: 'integer' }, last_page: { type: 'integer' } }, required: ['total', 'last_page'], values: {} },
    },
    required: ['data', 'meta'],
  };
  const takes = { type: 'object', properties: { q: { type: 'string' }, sort: { type: 'string' }, direction: { type: 'string' }, page: { type: 'integer' }, per_page: { type: 'string' } }, required: ['q', 'sort', 'direction', 'page', 'per_page'] };
  const shape = call.returns;
  call.takes = takes;
  call.returns = returns;
  sample.contract.backend.paths['/v2/books'].get = { takes, returns };
  sample.contract.maps = { 'books.rows': { purpose: "Turns Laravel's page of books into rows.", from: 'books.search', shape } };
  const page = sample.entries['books-page'];
  page.data.books.map = 'books.rows';
  page.data.books.input.per_page = page.data.books.input.size;
  delete page.data.books.input.size;
  return sample as unknown as ReturnType<typeof pagedDefinition>;
}

/** The client as generated from that contract, so the requests are the real ones. */
async function generated() {
  const folder = mkdtempSync(join(tmpdir(), 'ir-laravel-'));
  const file = contractFiles(laravelDefinition()).find(one => one.path === 'contract/client.ts');
  writeFileSync(join(folder, 'client.ts'), file?.content ?? '');
  const module = (await import(join(folder, 'client.ts'))) as {
    buildRequest(name: string, input?: unknown): { url: string; method: string; headers: Record<string, string>; body?: string };
    createClient(options: { baseUrl: string }): { call(name: string, input?: unknown): Promise<unknown> };
  };
  rmSync(folder, { recursive: true, force: true });
  return module;
}

const INPUT = { q: 'a', sort: 'title', direction: 'ascending', page: 2, per_page: '10' };

describe('the api-laravel connector', () => {
  test('answers what the plain client answers, and says it wants JSON', async () => {
    const client = await generated();
    const built = client.buildRequest('books.search', INPUT);
    const connector: Connector = laravelConnector(browser());
    const answer = await connector({ name: 'books.search', ...built, url: `${base}${built.url}`, input: INPUT });
    expect(seen[0]?.headers.get('accept')).toBe('application/json');
    expect(phpQuery(seen[0]?.search ?? '')).toEqual({ q: 'a', sort: 'title', direction: 'ascending', page: '2', per_page: '10' });
    expect(answer).toEqual(await client.createClient({ baseUrl: base }).call('books.search', INPUT));
    expect(cookieAsks).toBe(0);
  });

  test('writes arrays, filters and booleans in the query as PHP reads them', async () => {
    const connector = laravelConnector(browser());
    const input = { ids: [1, 2], filter: { author: 'x', tags: ['a', 'b'], sold: false }, in_stock: true, none: null };
    await connector(request('/api/books?ids=1&ids=2&filter=%7B%7D&in_stock=true', { input }));
    expect(phpQuery(seen[0]?.search ?? '')).toEqual({ ids: { '0': '1', '1': '2' }, filter: { author: 'x', tags: { '0': 'a', '1': 'b' }, sold: '0' }, in_stock: '1' });
  });

  test('a name already written with [] is not given a second pair, and a list of records is numbered', async () => {
    await laravelConnector(browser())(request('/api/books?ids%5B%5D=1&rows=x', { input: { 'ids[]': [1], rows: [{ id: 4 }] } }));
    expect([...new URLSearchParams(seen[0]?.search)]).toEqual([['ids[]', '1'], ['rows[0][id]', '4']]);
  });

  test('asks for the CSRF cookie before the first write only, and sends it back decoded', async () => {
    const connector = laravelConnector(browser());
    await Promise.all([connector(post('/api/a')), connector(post('/api/b'))]);
    await connector(post('/api/c'));
    expect(cookieAsks).toBe(1);
    expect(seen.map(one => one.headers.get('x-xsrf-token'))).toEqual(['example/token=', 'example/token=', 'example/token=']);
    expect(seen[0]?.body).toBe('{"email":""}');
  });

  test('after a 419 asks once more and sends the write again, once for calls refused together', async () => {
    const connector = laravelConnector(browser());
    await connector(post('/api/a'));
    token = 'example/next=';
    seen.length = 0;
    await Promise.all([connector(post('/api/a')), connector(post('/api/b'))]);
    expect(cookieAsks).toBe(2);
    expect(seen.length).toBe(4);
  });

  test('a second 419 is a refusal', async () => {
    expect((await refusal(laravelConnector(browser())(post('/api/419')))).status).toBe(419);
    expect(seen.length).toBe(2);
    expect(cookieAsks).toBe(2);
  });

  test.each([401, 403, 429])('status %i is thrown with its number and words', async status => {
    const error = await refusal(laravelConnector(browser())(request(`/api/${status}`)));
    expect(error.status).toBe(status);
    expect(error.message).not.toBe('');
    expect(error.retryAfter).toBe(status === 429 ? 30 : undefined);
  });

  test('a 422 carries the field messages', async () => {
    const error = await refusal(laravelConnector(browser())(post('/api/updates')));
    expect(error.status).toBe(422);
    expect(error.errors['tags.0']).toEqual(['The tags.0 field must be a string.']);
    expect(fieldErrors(error)).toEqual({ email: 'The email field is required.', 'tags.0': 'The tags.0 field must be a string.' });
    expect(fieldErrors(new Error('offline'))).toEqual({});
  });

  test('no content is an empty object', async () => {
    expect(await laravelConnector(browser())(request('/api/gone'))).toEqual({});
  });

  test('an abort rejects and reaches the request, and two asks send twice', async () => {
    const signals: (AbortSignal | null | undefined)[] = [];
    const own = browser();
    const connector = laravelConnector({ ...own, fetch: ((url: string, init?: RequestInit) => (signals.push(init?.signal), own.fetch(url, init))) as typeof fetch });
    const stop = new AbortController();
    const asked = connector(request('/api/slow', { signal: stop.signal }));
    setTimeout(() => stop.abort(), 20);
    await expect(asked).rejects.toThrow();
    expect(signals).toEqual([stop.signal]);
    seen.length = 0;
    await connector(request('/api/books'));
    await connector(request('/api/books'));
    expect(seen.length).toBe(2);
  });

  test('a write aborted while the cookie is on its way is never sent', async () => {
    const stop = new AbortController();
    stop.abort();
    await expect(laravelConnector(browser())(post('/api/a', { signal: stop.signal }))).rejects.toThrow();
    expect(seen.length).toBe(0);
  });

  test('a network failure rejects', async () => {
    await expect(laravelConnector(browser())(request('', { url: 'http://localhost:1/api' }))).rejects.toThrow();
  });
});

describe('the token and cookies stay with Laravel', () => {
  const PAGE = 'https://app.example.com';
  /** A page at PAGE, and a fetch that only notes what it is asked. */
  async function onPage(options: LaravelOptions, asked: ConnectorRequest) {
    const sent: { url: string; init: RequestInit | undefined }[] = [];
    const before = Reflect.getOwnPropertyDescriptor(globalThis, 'location');
    Reflect.defineProperty(globalThis, 'location', { configurable: true, value: { href: `${PAGE}/books/one`, origin: PAGE } });
    try {
      const note = (async (url: string, init?: RequestInit) => (sent.push({ url, init }), Response.json({}))) as typeof fetch;
      const error = await laravelConnector({ fetch: note, cookies: () => 'XSRF-TOKEN=example', ...options })(asked).then(
        () => undefined,
        (thrown: unknown) => thrown as Error,
      );
      return { sent, error };
    } finally {
      if (before === undefined) Reflect.deleteProperty(globalThis, 'location');
      else Reflect.defineProperty(globalThis, 'location', before);
    }
  }
  const write = (url: string): ConnectorRequest => post('', { url });

  test.each([
    ['another origin', 'https://other.example.net/api'],
    ['a look-alike host', 'https://app.example.com.other.net/api'],
    ['a host before an at sign', 'https://app.example.com@other.net/api'],
    ['a protocol-relative address', '//other.example.net/api'],
    ['backslashes', '\\\\other.example.net/api'],
    ['a subdomain not named', 'https://api.app.example.com/api'],
    ['the same host over http', 'http://app.example.com/api'],
    ['another port', 'https://app.example.com:8443/api'],
  ])('%s is refused before anything is sent', async (_what, url) => {
    for (const asked of [write(url), request('', { url })]) {
      const { sent, error } = await onPage({}, asked);
      expect(sent).toEqual([]);
      expect(error?.message).toContain('origin');
    }
  });

  test('the page\'s own origin is taken, written out or not', async () => {
    for (const url of ['/api/books', `${PAGE}/api/books`]) {
      const { sent, error } = await onPage({}, write(url));
      expect(error).toBeUndefined();
      expect(sent.map(one => one.url)).toEqual([`${PAGE}/sanctum/csrf-cookie`, `${PAGE}/api/books`]);
      expect(sent.map(one => one.init?.redirect)).toEqual(['error', 'error']);
    }
  });

  test('a subdomain the site names is taken, exactly', async () => {
    const origin = 'https://api.example.com';
    const named = await onPage({ origin }, write(`${origin}/api/books`));
    expect(named.sent.map(one => one.url)).toEqual([`${origin}/sanctum/csrf-cookie`, `${origin}/api/books`]);
    expect((await onPage({ origin }, write('https://v2.api.example.com/api'))).sent).toEqual([]);
    expect((await onPage({ origin: 'api.example.com' }, write(`${origin}/api`))).sent).toEqual([]);
  });

  test('a csrfCookie elsewhere is refused before anything is sent', async () => {
    for (const csrfCookie of ['https://other.example.net/sanctum/csrf-cookie', '//other.example.net/c']) {
      const { sent, error } = await onPage({ csrfCookie }, write('/api/books'));
      expect(sent).toEqual([]);
      expect(error?.message).toContain('origin');
    }
  });

  test('with no page and no origin named, nothing is sent', async () => {
    await expect(laravelConnector({ cookies: () => '' })(request('/api/books'))).rejects.toThrow('origin');
    expect(seen).toEqual([]);
  });

  test('a redirect is not followed, so the token goes nowhere else', async () => {
    const reached: string[] = [];
    const other = Bun.serve({ port: 0, fetch: incoming => (reached.push(incoming.headers.get('x-xsrf-token') ?? ''), Response.json({})) });
    const away = Bun.serve({ port: 0, fetch: incoming => (incoming.url.endsWith('/sanctum/csrf-cookie') ? new Response(null, { status: 204 }) : new Response(null, { status: 307, headers: { location: `http://localhost:${other.port}/took` } })) });
    const origin = `http://localhost:${away.port}`;
    try {
      const connector = laravelConnector({ origin, cookies: () => 'XSRF-TOKEN=example' });
      await expect(connector(request('', { url: `${origin}/api` }))).rejects.toThrow();
      await expect(connector(post('', { url: `${origin}/api` }))).rejects.toThrow();
      expect(reached).toEqual([]);
    } finally {
      other.stop(true);
      away.stop(true);
    }
  });

  test('a malformed token cookie does not throw: it is left out', async () => {
    const { sent, error } = await onPage({ cookies: () => 'XSRF-TOKEN=%E0%A4%A' }, write('/api/books'));
    expect(error).toBeUndefined();
    expect(new Headers(sent.at(-1)?.init?.headers).has('x-xsrf-token')).toBe(false);
  });
});

describe("Laravel's page of records in the paged list", () => {
  const rows = pagedRows((book: { id: number; title: string }) => ({ key: String(book.id), cells: [book.title] }));

  test('reads the total and the last page of a resource collection and of paginate()', () => {
    const data = [{ id: 1, title: 'A' }];
    const wanted = { rows: [{ key: '1', cells: ['A'] }], total: 23, pages: 3 };
    expect(rows({ data, links: {}, meta: { total: 23, last_page: 3 } })).toEqual(wanted);
    expect(rows({ data, total: 23, last_page: 3, next_page_url: null })).toEqual(wanted);
  });

  test('refuses a simple or cursor page, which has no total', () => {
    expect(() => rows({ data: [], current_page: 1, next_page_url: null })).toThrow('paginate()');
    expect(() => rows({ data: [], next_cursor: null, per_page: 10 })).toThrow('paginate()');
  });

  test('the wiring passes the check, and the layer draws rows from Laravel\'s answer', async () => {
    const definition = laravelDefinition();
    expect(check(definition).filter(problem => problem.severity === 'error')).toEqual([]);
    const client = await generated();
    const connector = laravelConnector(browser());
    const layer = createContractLayer({
      client: {
        call: (name: string, input?: unknown) => {
          const built = client.buildRequest(name, input);
          return connector({ name, ...built, url: `${base}${built.url}`, input: input as Record<string, unknown> });
        },
      },
      state: definition.contract.state,
      actions: definition.contract.actions,
      calls: definition.contract.calls,
      maps: definition.contract.maps ?? {},
      mappers: { 'books.rows': rows as (answer: unknown) => unknown },
    });
    const page = definition.entries['books-page'] as unknown as Parameters<typeof layer.load>[0];
    const { books } = await layer.load(page);
    expect(books).toMatchObject({ total: 23, pages: 3 });
    expect((books as { rows: unknown[] }).rows[0]).toEqual({ key: '1', cells: ['Book 1'] });
    layer.close();
  });
});

describe('a refused save', () => {
  /** The README's wiring for field messages: state, an action that sets it, and `field-error` bound to it. */
  const overlay: Overlay = {
    owners: {
      updates: {
        purpose: 'Asking for updates.',
        slices: { 'updates.refused': { purpose: 'What the server said about each field.', shape: { email: 'string' }, initial: { email: '' } } },
        actions: {
          'updates.save': { purpose: 'Asks for updates.', call: 'updates.send', takes: { email: 'string' }, sets: { 'updates.refused.email': '' } },
          'updates.refuse': { purpose: 'Shows what was refused.', takes: { email: 'string' }, sets: { 'updates.refused.email': '@args.email' } },
        },
      },
    } as never,
    entries: [
      {
        name: 'updates-page',
        level: 'page',
        kind: 'composition',
        route: '/updates',
        purpose: 'Asks for updates.',
        composition: [
          { heading: { rank: 1, text: '#updates.title' } },
          { 'text-field': { name: 'email', field: 'email', label: '#updates.email', 'on change': { 'updates.save': { email: '@event.value' } } } },
          { 'field-error': { for: 'email', text: '@state.updates.refused.email', when: '@state.updates.refused.email' } },
        ],
      } as never,
    ],
    words: { en: { 'updates.title': 'Updates', 'updates.email': 'Email' }, es: { 'updates.title': 'Novedades', 'updates.email': 'Correo' }, fr: { 'updates.title': 'Nouvelles', 'updates.email': 'Courriel' } },
    contract: {
      calls: { 'updates.send': { purpose: 'Asks for updates.', backend: { method: 'POST', path: '/api/updates' }, takes: { email: 'string' }, returns: {} } } as never,
      backend: { '/api/updates': { post: { takes: { type: 'object', properties: { email: { type: 'string' } }, required: ['email'] }, returns: { type: 'object' } } } } as never,
    },
  };

  test('the wiring passes the check, and the message reaches state the field-error reads', async () => {
    const definition = applyOverlay(laravelDefinition(), overlay, 'updates');
    expect(check(definition).filter(problem => problem.severity === 'error')).toEqual([]);
    const connector = laravelConnector(browser());
    const layer = createContractLayer({
      client: { call: (name: string, input?: unknown) => connector(post('/api/updates', { name, input: input as Record<string, unknown> })) },
      state: definition.contract.state,
      actions: definition.contract.actions,
      calls: definition.contract.calls,
    });
    const told = new Promise<void>(done => {
      layer.onOutcome(outcome => {
        if (outcome.action === 'updates.save' && outcome.status === 'failed') void layer.run({ action: 'updates.refuse', args: { email: fieldErrors(outcome.error)['email'] ?? '' } }).then(() => done());
      });
    });
    await layer.run({ action: 'updates.save', args: { email: '' } });
    await told;
    expect(layer.state.get()).toMatchObject({ updates: { refused: { email: 'The email field is required.' } } });
    layer.close();
  });
});
