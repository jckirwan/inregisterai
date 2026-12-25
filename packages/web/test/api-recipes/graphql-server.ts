/**
 * A small GraphQL server on this machine, with a real schema, for the GraphQL recipes. Each path is one way a server can
 * answer: `/graphql` as the GraphQL over HTTP spec says, `/legacy` with `application/json` and 200, and the failures.
 */
import { buildSchema, graphql, GraphQLError } from 'graphql';
import type { ConnectorRequest } from '../../src/contract/connector.ts';

/** Words the server puts in its errors. No error a recipe throws may hold them. */
export const INSIDE = 'row 7 of the internal table';

const schema = buildSchema(`
  type Book { id: ID! title: String! }
  type Shelf { name: String! keeper: String }
  type Query { book(id: ID!): Book books: [Book!]! locked: String shelf: Shelf wait(ms: Int!, say: String!): String! }
  type Mutation { addBook(title: String!): Book! }
`);

export interface Seen {
  readonly path: string;
  readonly method: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: { readonly query: string; readonly variables?: Record<string, unknown> };
}

export function startServer() {
  const seen: Seen[] = [];
  let dropped = 0;
  const books = [{ id: '1', title: 'First' }];
  const rootValue = {
    book: ({ id }: { id: string }) => books.find(book => book.id === id) ?? null,
    books: () => books,
    locked: () => {
      throw new GraphQLError(INSIDE, { extensions: { code: 'FORBIDDEN' } });
    },
    shelf: () => ({
      name: 'Top',
      keeper: () => {
        throw new GraphQLError(INSIDE);
      },
    }),
    wait: async ({ ms, say }: { ms: number; say: string }) => {
      await Bun.sleep(ms);
      return say;
    },
    addBook: ({ title }: { title: string }) => {
      const book = { id: String(books.length + 1), title };
      books.push(book);
      return book;
    },
  };
  const answer = (status: number, type: string, body: string): Response => new Response(body, { status, headers: { 'content-type': type } });
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    async fetch(request) {
      const { pathname: path, searchParams } = new URL(request.url);
      const byGet = request.method === 'GET';
      const body = (byGet ? { query: searchParams.get('query') ?? '', variables: JSON.parse(searchParams.get('variables') ?? '{}') } : await request.json()) as Seen['body'];
      seen.push({ path, method: request.method, headers: Object.fromEntries(request.headers), body });
      const errors = (code?: string): string => JSON.stringify({ errors: [{ message: INSIDE, ...(code === undefined ? {} : { extensions: { code } }) }] });
      // GraphQL over HTTP allows no mutation by GET.
      if (byGet && /(?:^|\})\s*mutation\b/.test(body.query)) return answer(405, 'text/plain', INSIDE);
      if (path === '/down') return answer(503, 'text/plain', INSIDE);
      if (path === '/page') return answer(200, 'text/html', `<p>${INSIDE}</p>`);
      if (path === '/broken') return answer(200, 'application/json', `{ ${INSIDE}`);
      if (path === '/empty') return answer(200, 'application/json', '{}');
      if (path === '/no-code') return answer(200, 'application/json', errors());
      if (path === '/unauthorised') return answer(401, 'application/graphql-response+json', errors('UNAUTHENTICATED'));
      if (path === '/unauthorised-200') return answer(200, 'application/json', errors('UNAUTHENTICATED'));
      if (path === '/hang') {
        await new Promise<void>(done => {
          request.signal.addEventListener('abort', () => {
            dropped += 1;
            done();
          });
        });
      }
      const result = await graphql({ schema, source: body.query, rootValue, variableValues: body.variables });
      if (path === '/legacy') return answer(200, 'application/json; charset=utf-8', JSON.stringify(result));
      return answer(result.data === undefined ? 400 : 200, 'application/graphql-response+json; charset=utf-8', JSON.stringify(result));
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    seen,
    /** How many requests to `/hang` the caller dropped. */
    dropped: () => dropped,
    stop: () => server.stop(true),
  };
}

/** A request as the contract sends it, for a read card with `GET`. The recipes use the name, the input, the headers and the signal. */
export function requestFor(name: string, input: Record<string, unknown> = {}, signal?: AbortSignal): ConnectorRequest {
  return { name, api: 'shop', method: 'GET', url: 'http://shop.invalid/graphql', headers: {}, input, ...(signal === undefined ? {} : { signal }) };
}

/** Waits until `done` says yes, for at most two seconds. */
export async function until(done: () => boolean): Promise<void> {
  for (let tries = 0; tries < 200 && !done(); tries += 1) await Bun.sleep(10);
}

/** The error a promise rejects with. Fails when it answers instead. */
export async function refusal(promise: Promise<unknown>): Promise<Error & { status?: number }> {
  try {
    await promise;
  } catch (error) {
    return error as Error & { status?: number };
  }
  throw new Error('It answered, and should have been refused.');
}
