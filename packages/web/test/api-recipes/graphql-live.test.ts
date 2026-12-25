/** GraphQL subscriptions into the contract's cache (0098), over a real graphql-ws server, with its own client and with Apollo. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { ApolloClient, gql, InMemoryCache } from '@apollo/client';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { buildSchema } from 'graphql';
import { createClient } from 'graphql-ws';
import type { Client } from 'graphql-ws';
import { handleProtocols, makeHandler } from 'graphql-ws/use/bun';
import type { Call } from '@inregister/definition';
import { createContractLayer } from '../../src/contract/layer.ts';
import type { LiveCall } from '../../src/contract/live.ts';
import { apolloLive } from '../../../../recipes/api-apollo/live.ts';
import { graphqlLive } from '../../../../recipes/api-graphql/live.ts';
import { until } from './graphql-server.ts';

const WHOLE = 'subscription Books($shelf: ID!) { books(shelf: $shelf) { title } }';
const ADDED = 'subscription Added($shelf: ID!) { added(shelf: $shelf) { title } }';
const BROKEN = 'subscription Broken($shelf: ID!) { broken(shelf: $shelf) { title } }';
const calls = { 'books.list': { purpose: '.', backend: { method: 'GET', path: '/books' }, takes: { type: 'object', properties: { shelf: { type: 'string' } } }, returns: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] } } } } as unknown as Record<string, Call>;

/** Who is subscribed, by field and shelf, and the way to send them something. */
const open = new Map<string, Set<(value: unknown) => void>>();
function stream(field: string, shelf: string): AsyncIterableIterator<unknown> {
  const queue: unknown[] = [];
  let over = false;
  let wake: () => void = () => {};
  const push = (value: unknown): void => {
    queue.push({ [field]: value });
    wake();
  };
  const key = `${field} ${shelf}`;
  const all = open.get(key) ?? new Set();
  open.set(key, all.add(push));
  // Written out, not a generator: a generator that waits for a message cannot be ended until one comes.
  return {
    [Symbol.asyncIterator]() {
      return this;
    },
    async next() {
      while (queue.length === 0 && !over) await new Promise<void>(done => (wake = done));
      return over ? { value: undefined, done: true } : { value: queue.shift(), done: false };
    },
    async return() {
      over = true;
      all.delete(push);
      wake();
      return { value: undefined, done: true };
    },
  };
}
const count = (key: string): number => open.get(key)?.size ?? 0;
const send = (key: string, value: unknown): void => open.get(key)?.forEach(push => push(value));

const schema = buildSchema(`
  type Book { title: String! }
  type Query { none: String }
  type Subscription { books(shelf: ID!): [Book!]! added(shelf: ID!): Book! broken(shelf: ID!): Book! }
`);
const field = (name: string) => ({ shelf }: { shelf: string }) => stream(name, shelf);
interface Socket {
  close(code?: number, reason?: string): void;
}
const sockets = new Set<Socket>();
let server: ReturnType<typeof Bun.serve>;
beforeAll(() => {
  const handler = makeHandler({ schema, roots: { subscription: { books: field('books'), added: field('added'), broken: field('broken') } } });
  server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch: (request, self) => {
      if (!handleProtocols(request.headers.get('sec-websocket-protocol') ?? '')) return new Response('', { status: 404 });
      return self.upgrade(request, { data: undefined as never }) ? undefined : new Response('', { status: 500 });
    },
    websocket: {
      ...handler,
      open: (socket: Socket) => {
        sockets.add(socket);
        return handler.open?.(socket as never);
      },
      close: (socket: Socket, code: number, reason: string) => {
        sockets.delete(socket);
        return handler.close?.(socket as never, code, reason);
      },
    } as never,
  });
});
// Not waited for: Bun's stop can outlast the hook when a WebSocket was closed by the server.
afterAll(() => void server.stop(true));

type Way = { readonly document: string; readonly pick?: (data: Record<string, unknown>) => unknown; readonly change?: (last: unknown, data: Record<string, unknown>) => unknown };
const TOOLS: Record<string, (ws: Client, one: Way, problems: unknown[]) => Record<string, LiveCall>> = {
  'api-graphql': (ws, one, problems) => graphqlLive(ws, { 'books.list': one }, (_call, problem) => problems.push(problem)),
  'api-apollo': (ws, { document, ...rest }, problems) =>
    apolloLive({
      client: new ApolloClient({ link: new GraphQLWsLink(ws), cache: new InMemoryCache() }),
      calls: { 'books.list': { document: gql(document), ...rest } },
      socket: ws,
      onProblem: (_call, problem) => problems.push(problem),
    }),
};

describe.each(Object.keys(TOOLS))('%s', tool => {
  const start = (one: Way) => {
    const ws = createClient({ url: `ws://127.0.0.1:${server.port}`, retryWait: () => Bun.sleep(5), shouldRetry: () => true });
    const problems: unknown[] = [];
    let backend: { title: string }[] = [{ title: 'First' }];
    let asked = 0;
    const client = { call: async () => ((asked += 1), backend) };
    const layer = createContractLayer({ client: client as never, state: {}, actions: {}, calls, keepAs: `live-${tool}`, live: TOOLS[tool]!(ws, one, problems) });
    const query = layer.query('books.list', { shelf: tool });
    const stop = query.subscribe(() => {});
    const end = async (): Promise<void> => {
      layer.close();
      await ws.dispose();
      // The next test must not find this one's streams.
      await until(() => [...open.values()].every(all => all.size === 0));
      expect([...open.values()].every(all => all.size === 0)).toBe(true);
    };
    return { ws, problems, layer, query, stop, end, asked: () => asked, set: (next: typeof backend) => (backend = next) };
  };
  const titles = (value: unknown): string[] => ((value ?? []) as { title: string }[]).map(one => one.title);

  test('a message with the whole answer is what every reader sees, with no fetch', async () => {
    const at = start({ document: WHOLE, pick: data => (data['books'] as { title: string }[]).map(({ title }) => ({ title })) });
    await until(() => count(`books ${tool}`) === 1 && titles(at.query.get().value).length === 1);
    send(`books ${tool}`, [{ title: 'First' }, { title: 'Second' }]);
    await until(() => titles(at.query.get().value).length === 2);
    expect(titles(at.query.get().value)).toEqual(['First', 'Second']);
    expect(at.asked()).toBe(1);
    at.stop();
    await until(() => count(`books ${tool}`) === 0);
    expect(count(`books ${tool}`)).toBe(0);
    await at.end();
  });

  test('a message with one change is added to the last answer', async () => {
    const at = start({ document: ADDED, change: (last, data) => [...(last as unknown[]), { title: (data['added'] as { title: string }).title }] });
    await until(() => count(`added ${tool}`) === 1 && titles(at.query.get().value).length === 1);
    send(`added ${tool}`, { title: 'Second' });
    await until(() => titles(at.query.get().value).length === 2);
    expect(titles(at.query.get().value)).toEqual(['First', 'Second']);
    await at.end();
  });

  test('with neither, a message asks the call again', async () => {
    const at = start({ document: ADDED });
    await until(() => count(`added ${tool}`) === 1 && titles(at.query.get().value).length === 1);
    at.set([{ title: 'Fetched' }]);
    send(`added ${tool}`, { title: 'Second' });
    await until(() => titles(at.query.get().value)[0] === 'Fetched');
    expect([titles(at.query.get().value), at.asked()]).toEqual([['Fetched'], 2]);
    await at.end();
  });

  test.each([[4205, 'lost'], [1000, 'closed as usual']])('after a connection lost with %d the tool connects again, and the call is asked for what was missed', async (code, reason) => {
    const at = start({ document: ADDED, change: last => last });
    await until(() => count(`added ${tool}`) === 1 && at.asked() === 1);
    at.set([{ title: 'Missed' }]);
    for (const socket of sockets) socket.close(code, reason);
    await until(() => titles(at.query.get().value)[0] === 'Missed');
    await until(() => count(`added ${tool}`) === 1);
    expect([titles(at.query.get().value), count(`added ${tool}`)]).toEqual([['Missed'], 1]);
    await at.end();
  });

  test('a pick or a change that throws ends no stream, neither its own nor another on the same connection', async () => {
    let bad = true;
    const at = start({
      document: ADDED,
      pick: data => {
        if (bad) throw new Error('no field');
        return [data['added']].map(one => ({ title: (one as { title: string }).title }));
      },
    });
    await until(() => count(`added ${tool}`) === 1 && titles(at.query.get().value).length === 1);
    send(`added ${tool}`, { title: 'Bad' });
    await until(() => at.problems.length > 0);
    bad = false;
    send(`added ${tool}`, { title: 'Good' });
    await until(() => titles(at.query.get().value)[0] === 'Good');
    expect([at.problems.map(String), titles(at.query.get().value), at.asked()]).toEqual([['Error: no field'], ['Good'], 1]);
    await at.end();
  });

  test('a message that is an error goes to the log, and what was shown stays', async () => {
    const at = start({ document: BROKEN, pick: data => data['broken'] });
    await until(() => count(`broken ${tool}`) === 1 && titles(at.query.get().value).length === 1);
    send(`broken ${tool}`, { title: null });
    await until(() => at.problems.length > 0);
    expect(at.problems).toHaveLength(1);
    expect(titles(at.query.get().value)).toEqual(['First']);
    await at.end();
  });
});
