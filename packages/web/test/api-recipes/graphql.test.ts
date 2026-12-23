import { afterAll, describe, expect, test } from 'bun:test';
import type { Connector } from '../../src/contract/connector.ts';
import { graphqlConnector } from '../../../../recipes/api-graphql/connector.ts';
import type { GraphQLCall } from '../../../../recipes/api-graphql/connector.ts';
import { INSIDE, refusal, requestFor, startServer, until } from './graphql-server.ts';

const server = startServer();
afterAll(() => server.stop());

const BOOK: GraphQLCall = { document: 'query Book($id: ID!) { book(id: $id) { id title } }', pick: data => data['book'] };
const calls: Record<string, GraphQLCall> = {
  'books.one': BOOK,
  'books.add': { document: 'mutation Add($title: String!) { addBook(title: $title) { title } }', pick: data => data['addBook'] },
  'books.locked': { document: '{ locked }', pick: data => data['locked'] },
  'books.wrong': { document: '{ nothingOfTheSort }', pick: data => data },
  'shelf.get': { document: '{ shelf { name keeper } }', pick: data => data['shelf'] },
  'shelf.partial': { document: '{ shelf { name keeper } }', pick: data => data['shelf'], partial: true },
  'locked.partial': { document: '{ locked }', pick: data => data['locked'], partial: true },
  wait: { document: 'query Wait($ms: Int!, $say: String!) { wait(ms: $ms, say: $say) }', pick: data => data['wait'] },
  'pick.breaks': { document: '{ books { id } }', pick: () => { throw new Error(INSIDE); } },
};
const at = (path = '/graphql'): Connector => graphqlConnector({ endpoint: `${server.url}${path}`, calls });
const one = requestFor('books.one', { id: '1' });

describe('an answer', () => {
  test('equals what a plain fetch of the same query gets, from both media types', async () => {
    const plain = (await (await fetch(`${server.url}/graphql`, { method: 'POST', body: JSON.stringify({ query: BOOK.document, variables: { id: '1' } }) })).json()) as { data: { book: unknown } };
    expect(await at()(one)).toEqual(plain.data.book);
    expect(await at('/legacy')(one)).toEqual(plain.data.book);
  });

  test('is sent by POST with the input as variables, both media types accepted and the headers kept', async () => {
    await at()({ ...one, headers: { 'x-site': 'here', Accept: 'text/plain' } });
    const sent = server.seen.at(-1);
    expect(sent?.method).toBe('POST');
    expect(sent?.body).toEqual({ query: BOOK.document, variables: { id: '1' } });
    expect(sent?.headers['accept']).toBe('application/graphql-response+json, application/json;q=0.9');
    expect(sent?.headers['content-type']).toBe('application/json');
    expect(sent?.headers['x-site']).toBe('here');
  });

  test('a mutation sends its input too', async () => {
    expect(await at()(requestFor('books.add', { title: 'Second' }))).toEqual({ title: 'Second' });
  });

  test('two asks send twice', async () => {
    const before = server.seen.length;
    await at()(one);
    await at()(one);
    expect(server.seen.length - before).toBe(2);
  });

  test('two calls at once do not mix', async () => {
    const send = at();
    expect(await Promise.all([send(requestFor('wait', { ms: 40, say: 'slow' })), send(requestFor('wait', { ms: 1, say: 'fast' }))])).toEqual(['slow', 'fast']);
  });
});

describe('a refusal has a status and none of the server words', () => {
  const cases: readonly (readonly [string, string, string, number])[] = [
    ['errors with 200 and a code', '/graphql', 'books.locked', 403],
    ['errors with 200 as application/json', '/legacy', 'books.locked', 403],
    ['errors with 200 and no code', '/no-code', 'books.one', 502],
    ['a code with 200', '/unauthorised-200', 'books.one', 401],
    ['errors with 401', '/unauthorised', 'books.one', 401],
    ['a request error with 400', '/graphql', 'books.wrong', 400],
    ['503 with text', '/down', 'books.one', 503],
    ['a 200 that is not JSON', '/page', 'books.one', 502],
    ['JSON that does not parse', '/broken', 'books.one', 502],
    ['neither data nor errors', '/empty', 'books.one', 502],
    ['partial data', '/graphql', 'shelf.get', 502],
    ['a pick that throws', '/graphql', 'pick.breaks', 502],
  ];
  for (const [name, path, call, status] of cases) {
    test(`${name}: ${status}`, async () => {
      const error = await refusal(at(path)(requestFor(call, { id: '1' })));
      expect(error.status).toBe(status);
      expect(`${error.message} ${JSON.stringify(error)} ${String(error.cause)}`).not.toContain(INSIDE);
    });
  }

  test('partial data is taken only when the call says so, and only when there is some', async () => {
    expect(await at()(requestFor('shelf.partial'))).toEqual({ name: 'Top', keeper: null });
    expect((await refusal(at('/no-code')(requestFor('locked.partial')))).status).toBe(502);
  });

  test('the site can read the errors to log them', async () => {
    const logged: unknown[] = [];
    const send = graphqlConnector({ endpoint: `${server.url}/graphql`, calls, onRefusal: (call, status, errors) => logged.push([call, status, (errors[0] as { message: string }).message]) });
    await refusal(send(requestFor('books.locked')));
    expect(logged).toEqual([['books.locked', 403, INSIDE]]);
  });

  test('a network failure rejects', async () => {
    const send = graphqlConnector({ endpoint: 'http://127.0.0.1:1/graphql', calls });
    await refusal(send(one));
  });
});

test('abort rejects and reaches the request', async () => {
  const stop = new AbortController();
  const before = server.seen.length;
  const asked = refusal(at('/hang')(requestFor('books.one', { id: '1' }, stop.signal)));
  await until(() => server.seen.length > before);
  stop.abort();
  expect((await asked).name).toBe('AbortError');
  await until(() => server.dropped() > 0);
  expect(server.dropped()).toBe(1);
});

describe('a call with no document', () => {
  test('is an error that names it', async () => {
    expect((await refusal(at()(requestFor('books.none')))).message).toContain('"books.none"');
    expect((await refusal(at()(requestFor('toString')))).message).toContain('"toString"');
  });

  test('goes to the other connector while a site moves over', async () => {
    const send: Connector = graphqlConnector({ endpoint: `${server.url}/graphql`, calls, otherwise: async (request: Parameters<Connector>[0]) => `${request.method} the old way` });
    expect(await send(requestFor('books.none'))).toBe('GET the old way');
    expect(await send(one)).toEqual({ id: '1', title: 'First' });
  });
});
