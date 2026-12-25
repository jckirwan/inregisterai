import { afterAll, describe, expect, test } from 'bun:test';
import { ApolloClient, ApolloLink, gql, HttpLink, InMemoryCache } from '@apollo/client';
import type { Connector } from '../../src/contract/connector.ts';
import { apolloConnector, statusLink } from '../../../../recipes/api-apollo/connector.ts';
import type { ApolloCall } from '../../../../recipes/api-apollo/connector.ts';
import { INSIDE, refusal, requestFor, startServer, until } from './graphql-server.ts';
import { proveConnector } from './conformance.ts';
import { graphqlWire, PROOF_DOCUMENTS } from './graphql-wire.ts';

const server = startServer();
afterAll(() => server.stop());

const BOOK = gql`query Book($id: ID!) { book(id: $id) { id title } }`;
const book = (data: Record<string, unknown>): unknown => {
  const one = data['book'] as { id: string; title: string };
  return { id: one.id, title: one.title };
};
const calls: Record<string, ApolloCall> = {
  'books.one': { document: BOOK, pick: book },
  'books.add': { document: gql`mutation Add($title: String!) { addBook(title: $title) { id title } }`, pick: data => (data['addBook'] as { title: string }).title },
  'books.locked': { document: gql`{ locked }`, pick: data => data['locked'] },
  'books.wrong': { document: gql`{ nothingOfTheSort }`, pick: data => data },
  'shelf.get': { document: gql`{ shelf { name keeper } }`, pick: data => (data['shelf'] as { name: string }).name },
  'shelf.partial': { document: gql`{ shelf { name keeper } }`, pick: data => (data['shelf'] as { name: string }).name, partial: true },
  wait: { document: gql`query Wait($ms: Int!, $say: String!) { wait(ms: $ms, say: $say) }`, pick: data => data['wait'] },
  'books.watch': { document: gql`subscription { books { id } }`, pick: data => data },
};

/** A site's client: its own link chain, its own defaults that would keep answers, and query deduplication left on. */
function siteClient(path = '/graphql', ran: string[] = []) {
  const mine = new ApolloLink((operation, forward) => {
    ran.push(operation.operationName ?? '');
    operation.setContext((before: { headers?: Record<string, string> }) => ({ headers: { ...before.headers, 'x-from-link': 'yes' } }));
    return forward(operation);
  });
  return new ApolloClient({
    link: ApolloLink.from([statusLink, mine, new HttpLink({ uri: `${server.url}${path}` })]),
    cache: new InMemoryCache(),
    // The cast stands in for the site's own `DeclareDefaultOptions`.
    defaultOptions: { query: { fetchPolicy: 'cache-first', errorPolicy: 'all', context: { headers: { 'x-from-defaults': 'yes' } } }, mutate: { errorPolicy: 'all' } } as unknown as ApolloClient.DefaultOptions,
  });
}
const at = (path?: string): Connector => apolloConnector({ client: siteClient(path), calls });
const one = requestFor('books.one', { id: '1' });

describe('an answer', () => {
  test('equals what a plain fetch of the same query gets', async () => {
    const plain = (await (await fetch(`${server.url}/graphql`, { method: 'POST', body: JSON.stringify({ query: '{ book(id: "1") { id title } }' }) })).json()) as { data: { book: unknown } };
    expect(await at()(one)).toEqual(plain.data.book);
  });

  test('goes through the link chain with the input, the headers of the contract and the site defaults', async () => {
    const ran: string[] = [];
    await apolloConnector({ client: siteClient('/graphql', ran), calls })({ ...one, headers: { 'x-contract': 'yes' } });
    const sent = server.seen.at(-1);
    expect(ran).toEqual(['Book']);
    expect(sent?.body.variables).toEqual({ id: '1' });
    expect([sent?.headers['x-contract'], sent?.headers['x-from-link'], sent?.headers['x-from-defaults']]).toEqual(['yes', 'yes', 'yes']);
  });

  test('keeps nothing: two asks send twice, at once or one after the other, and the cache stays empty', async () => {
    const client = siteClient();
    const send = apolloConnector({ client, calls });
    const before = server.seen.length;
    await send(one);
    await send(one);
    await Promise.all([send(one), send(one)]);
    expect(await send(requestFor('books.add', { title: 'Second' }))).toBe('Second');
    expect(server.seen.length - before).toBe(5);
    expect(client.cache.extract()).toEqual({});
  });
});

describe('a refusal has a status and none of the server words', () => {
  const cases: readonly (readonly [string, string, string, number])[] = [
    ['errors with 200 and a code', '/graphql', 'books.locked', 403],
    ['errors with 200 and no code', '/no-code', 'books.one', 502],
    ['errors with 401 (CombinedGraphQLErrors)', '/unauthorised', 'books.one', 401],
    ['a request error with 400', '/graphql', 'books.wrong', 400],
    ['503 with text (ServerError)', '/down', 'books.one', 503],
    ['a 200 that is not JSON', '/page', 'books.one', 502],
    ['neither data nor errors', '/empty', 'books.one', 502],
    ['partial data', '/graphql', 'shelf.get', 502],
  ];
  for (const [name, path, call, status] of cases) {
    test(`${name}: ${status}`, async () => {
      const error = await refusal(at(path)(requestFor(call, { id: '1' })));
      expect(error.status).toBe(status);
      expect(`${error.message} ${JSON.stringify(error)} ${String(error.cause)}`).not.toContain(INSIDE);
    });
  }

  test('a refused mutation has its status', async () => {
    expect((await refusal(at('/down')(requestFor('books.add', { title: 'x' })))).status).toBe(503);
    expect((await refusal(at('/no-code')(requestFor('books.add', { title: 'x' })))).status).toBe(502);
  });

  test('partial data is taken when the call says so, and a failure with no data is still a refusal', async () => {
    expect(await at()(requestFor('shelf.partial'))).toBe('Top');
    expect((await refusal(at('/down')(requestFor('shelf.partial')))).status).toBe(503);
  });

  test('without statusLink, an error with a 401 takes its status from the code', async () => {
    const client = new ApolloClient({ link: new HttpLink({ uri: `${server.url}/unauthorised` }), cache: new InMemoryCache() });
    expect((await refusal(apolloConnector({ client, calls })(one))).status).toBe(401);
  });
});

describe('abort', () => {
  test('rejects and reaches the request', async () => {
    for (const [name, input] of [['books.one', { id: '1' }], ['books.add', { title: 'x' }]] as const) {
      const stop = new AbortController();
      const before = server.seen.length;
      const dropped = server.dropped();
      const asked = refusal(at('/hang')(requestFor(name, input, stop.signal)));
      await until(() => server.seen.length > before);
      stop.abort();
      expect((await asked).name).toBe('AbortError');
      await until(() => server.dropped() > dropped);
      expect(server.dropped()).toBe(dropped + 1);
    }
  });

  test('a call withdrawn before it is sent is not sent', async () => {
    const stop = new AbortController();
    stop.abort();
    const before = server.seen.length;
    expect((await refusal(at()(requestFor('books.one', { id: '1' }, stop.signal)))).name).toBe('AbortError');
    expect(server.seen.length).toBe(before);
  });
});

test('a subscription and a call with no document are errors, and the other connector takes the rest', async () => {
  expect((await refusal(at()(requestFor('books.watch')))).message).toContain('subscription');
  expect((await refusal(at()(requestFor('books.none')))).message).toContain('"books.none"');
  const send: Connector = apolloConnector({ client: siteClient(), calls, otherwise: async () => 'the old way' });
  expect(await send(requestFor('books.none'))).toBe('the old way');
});

proveConnector('api-apollo', {
  wire: graphqlWire,
  make: ({ address }) =>
    apolloConnector({
      client: new ApolloClient({ link: ApolloLink.from([statusLink, new HttpLink({ uri: `${address}/graphql` })]), cache: new InMemoryCache() }),
      calls: Object.fromEntries(Object.entries(PROOF_DOCUMENTS).map(([name, document]) => [name, { document: gql(document), pick: (data: Record<string, unknown>) => data['answer'] }])),
    }),
});
