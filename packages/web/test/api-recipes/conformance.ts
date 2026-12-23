import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import type { AddressInfo, Server, Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Definition } from '@inregister/definition';
import { loadDefinition } from '@inregister/definition';
import { contractFiles } from '../../../generate/src/contract.ts';
import type { Connector } from '../../src/contract/connector.ts';

/**
 * What every connector must do (#237), proved against a small server on this machine and through the generated client, the
 * way a site uses it. A recipe's test says how its connector is made, and nothing else:
 *
 *     proveConnector('api-axios', { make: ({ address }) => axiosConnector(axios.create({ baseURL: address })) });
 *
 * `make` runs once, so a tool that keeps answers between calls is caught. The calls are in CALLS. A tool that does not
 * speak REST, such as GraphQL, gives a `wire`: how its request names a call and its input, and how an answer is written.
 */

/** The calls the server answers. All are to the API `shop`. */
export const CALLS = {
  /** Gives `{ items: [{ id, title }], page }`, made from the input. */
  'books.list': { method: 'GET', path: '/books', takes: { search: 'string', page: 'integer' } },
  /** Gives `{ id, title }`. Some ids are special: `refuse-<status>`, `empty` (a 204), `drop` and `wait`. */
  'books.get': { method: 'GET', path: '/books/{id}', takes: { id: 'string' } },
  /** Gives `{ id, title }`, and counts as a write. */
  'books.add': { method: 'POST', path: '/shelves/{shelf}/books', takes: { shelf: 'string', title: 'string', copies: 'integer' } },
} as const;

/** The refusals a connector must tell apart. */
export const REFUSALS = [400, 401, 403, 404, 409, 422, 429, 500, 503] as const;

export interface Asked {
  readonly name: string;
  readonly input: Readonly<Record<string, unknown>>;
}

/** One request as the server received it. */
export interface Received {
  readonly method: string;
  /** The path and the query string. */
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string;
}

/** What the server writes back. */
export interface Written {
  readonly status: number;
  readonly body: unknown;
}

export interface Wire {
  /** Which call a request is, and its input. Undefined is answered 404. */
  read(request: Received): Asked | undefined;
  /** How an answer, or a refusal, is written. `answer` is the plain answer, or undefined for a refusal. */
  write(asked: Asked, answer: { readonly status: number; readonly body?: unknown }): Written;
}

/** The plain wire: the method and path of each call, as the generated client sends them. */
export const REST: Wire = {
  read({ method, url, body }) {
    for (const [name, call] of Object.entries(CALLS)) {
      if (call.method !== method) continue;
      const names = [...call.path.matchAll(/\{([^}]*)\}/g)].map(match => match[1] ?? '');
      const found = new RegExp(`^${call.path.replace(/\{[^}]*\}/g, '([^/]+)')}$`).exec(url.pathname);
      if (found === null) continue;
      const takes: Readonly<Record<string, string>> = call.takes;
      const query = Object.fromEntries([...url.searchParams].map(([field, value]) => [field, takes[field] === 'integer' ? Number(value) : value]));
      const sent = body === '' ? {} : (JSON.parse(body) as Record<string, unknown>);
      return { name, input: { ...query, ...sent, ...Object.fromEntries(names.map((field, index) => [field, decodeURIComponent(found[index + 1] ?? '')])) } };
    }
    return undefined;
  },
  write: (_asked, answer) => ({ status: answer.status, body: answer.body ?? { error: 'refused' } }),
};

export interface Proof {
  /** Makes the connector, once. `address` is the server's, with no slash at the end. */
  readonly make: (place: { readonly address: string }) => Connector | Promise<Connector>;
  readonly wire?: Wire;
}

interface Client {
  call(name: string, input?: unknown, init?: { signal?: AbortSignal }): Promise<unknown>;
}

/** Just the three calls, to the API `shop`. */
function definitionOf(): Definition {
  const sample = loadDefinition(join(import.meta.dir, '..', '..', '..', '..', 'definition'));
  const calls = Object.fromEntries(
    Object.entries(CALLS).map(([name, call]) => [
      name,
      {
        purpose: 'A call to prove a connector with.',
        backend: { method: call.method, path: call.path, api: 'shop' },
        takes: { type: 'object', properties: Object.fromEntries(Object.entries(call.takes).map(([field, type]) => [field, { type }])), required: Object.keys(call.takes) },
        returns: { type: 'object' },
      },
    ]),
  );
  return { ...sample, contract: { ...sample.contract, apis: { shop: { purpose: 'The shop.', base: { $setting: 'shop.url' } } }, calls, maps: {} } } as unknown as Definition;
}

/** The answer to each call, worked out from its input alone, so two answers that were mixed up show. */
function answerTo({ name, input }: Asked): unknown {
  if (name === 'books.list') return { items: [{ id: 'one', title: `${String(input['search'])} on page ${String(input['page'])}` }], page: input['page'] };
  if (name === 'books.get') return { id: input['id'], title: `Book ${String(input['id'])}` };
  return { id: `${String(input['shelf'])}-${String(input['copies'])}`, title: input['title'] };
}

const until = async (true_: () => boolean, what: string): Promise<void> => {
  const end = Date.now() + 3000;
  while (!true_()) {
    if (Date.now() > end) throw new Error(`Waited 3 seconds for ${what}.`);
    await Bun.sleep(5);
  }
};

const caught = async (work: Promise<unknown>): Promise<unknown> => {
  try {
    await work;
  } catch (problem) {
    return problem;
  }
  throw new Error('The call was answered, and it had to be refused.');
};

/** Proves one connector. Call it at the top of a test file. */
export function proveConnector(title: string, proof: Proof): void {
  const wire = proof.wire ?? REST;
  /** Every call the server was asked, in order. */
  let asked: Asked[] = [];
  /** Requests to `wait` whose connection closed before an answer. */
  let gone = 0;
  let server: ReturnType<typeof Bun.serve>;
  /** In front of the server, passing every byte on, so a connection can be cut the way a network cuts one. */
  let line: Server;
  const open = new Set<Socket>();
  let folder = '';
  let plain: Client;
  let tested: Client;

  const say = (written: Written): Response => Response.json(written.body, { status: written.status });
  const answer = async (request: Request, by: Wire, url: URL): Promise<Response> => {
    const got = by.read({ method: request.method, url, headers: request.headers, body: await request.text() });
    if (got === undefined) return say({ status: 404, body: { error: 'no such call' } });
    asked.push(got);
    const id = String(got.input['id'] ?? '');
    if (id === 'empty') return new Response(null, { status: 204 });
    if (id === 'drop') for (const socket of open) socket.destroy();
    if (id === 'wait') {
      return new Promise(done => {
        request.signal.addEventListener('abort', () => {
          gone += 1;
          done(new Response(null, { status: 499 }));
        });
      });
    }
    const refused = /^refuse-(\d+)$/.exec(id)?.[1];
    if (refused !== undefined) return say(by.write(got, { status: Number(refused) }));
    // The first pages answer last, so answers do not come back in the order they were asked.
    if (typeof got.input['page'] === 'number') await Bun.sleep(Math.max(0, 40 - got.input['page'] * 5));
    return say(by.write(got, { status: 200, body: answerTo(got) }));
  };

  describe(`${title}: what every connector must do`, () => {
    beforeAll(async () => {
      // The plain client asks under /rest, so both are answered by one server, whatever the connector speaks.
      server = Bun.serve({
        port: 0,
        hostname: '127.0.0.1',
        fetch(request) {
          const url = new URL(request.url);
          if (!url.pathname.startsWith('/rest/')) return answer(request, wire, url);
          url.pathname = url.pathname.slice('/rest'.length);
          return answer(request, REST, url);
        },
      });
      line = createServer(near => {
        const far = connect(server.port ?? 0, '127.0.0.1');
        open.add(near);
        for (const [one, other] of [[near, far], [far, near]] as const) {
          one.on('error', () => other.destroy());
          one.on('close', () => {
            open.delete(near);
            other.destroy();
          });
          one.pipe(other);
        }
      });
      await new Promise<void>(done => line.listen(0, '127.0.0.1', done));
      const address = `http://127.0.0.1:${(line.address() as AddressInfo).port}`;
      folder = mkdtempSync(join(tmpdir(), 'ir-connector-'));
      const file = join(folder, 'client.ts');
      writeFileSync(file, contractFiles(definitionOf()).find(item => item.path === 'contract/client.ts')?.content ?? '');
      const made = (await import(file)) as { createClient(options: Readonly<Record<string, unknown>>): Client };
      plain = made.createClient({ baseUrl: '', settings: { 'shop.url': `${address}/rest` } });
      tested = made.createClient({ baseUrl: '', settings: { 'shop.url': address }, connectors: { shop: await proof.make({ address }) } });
    });
    afterAll(async () => {
      for (const socket of open) socket.destroy();
      line.close();
      await server.stop(true);
      rmSync(folder, { recursive: true, force: true });
    });

    const asks: readonly (readonly [string, Readonly<Record<string, unknown>>])[] = [
      ['books.list', { search: 'sea & "sky" ü', page: 2 }],
      ['books.get', { id: 'a b/c' }],
      ['books.add', { shelf: 'top', title: 'Tides {of} $time', copies: 3 }],
    ];

    test.each(asks)('%s: the input arrives, and the answer is the plain client\'s', async (name, input) => {
      asked = [];
      const expected = await plain.call(name, input);
      const given = await tested.call(name, input);
      expect(given).toEqual(expected);
      expect(asked).toEqual([
        { name, input },
        { name, input },
      ]);
    });

    test.each([...REFUSALS])('a refusal with %d is an error with that status', async status => {
      asked = [];
      const problem = await caught(tested.call('books.get', { id: `refuse-${status}` }));
      expect(problem).toMatchObject({ name: 'ApiError', call: 'books.get', status });
      // What the connector threw is kept, so a site can read more of it, such as which fields were wrong.
      expect((problem as Error).cause).toMatchObject({ status });
      // A refusal is told once. Asking again is the cache's to decide.
      expect(asked).toHaveLength(1);
    });

    // Only for a tool that speaks REST: with a wire of its own, what an empty success looks like is the tool's to say.
    test.if(proof.wire === undefined)('a success with no body is an empty answer', async () => {
      expect(await tested.call('books.get', { id: 'empty' })).toEqual({});
    });

    test('a connection that fails is an error, not an answer', async () => {
      expect(await caught(tested.call('books.get', { id: 'drop' }))).toBeInstanceOf(Error);
    });

    test('an abort rejects the call and reaches the request', async () => {
      asked = [];
      gone = 0;
      const stop = new AbortController();
      const call = caught(tested.call('books.get', { id: 'wait' }, { signal: stop.signal }));
      await until(() => asked.length === 1, 'the request to arrive');
      stop.abort();
      const ended = await Promise.race([call.then(() => true), Bun.sleep(1000).then(() => false)]);
      expect(ended).toBe(true);
      await until(() => gone === 1, 'the request to be closed');
    });

    test('a call that was stopped does not stop the next one', async () => {
      expect(await tested.call('books.get', { id: 'after' })).toEqual({ id: 'after', title: 'Book after' });
    });

    test('asking twice sends twice: the connector keeps no answer', async () => {
      asked = [];
      await tested.call('books.list', { search: 'again', page: 1 });
      await tested.call('books.list', { search: 'again', page: 1 });
      expect(asked).toHaveLength(2);
    });

    test('two writes at once are both sent', async () => {
      asked = [];
      await Promise.all([1, 2].map(() => tested.call('books.add', { shelf: 'low', title: 'Same', copies: 1 })));
      expect(asked).toHaveLength(2);
    });

    test('calls at once do not mix', async () => {
      const pages = [1, 2, 3, 4, 5, 6];
      const [lists, one] = await Promise.all([Promise.all(pages.map(page => tested.call('books.list', { search: 'many', page }))), tested.call('books.get', { id: 'beside' })]);
      expect(lists).toEqual(pages.map(page => ({ items: [{ id: 'one', title: `many on page ${page}` }], page })));
      expect(one).toEqual({ id: 'beside', title: 'Book beside' });
    });
  });
}
