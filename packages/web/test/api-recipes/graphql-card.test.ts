/** The GraphQL call card as the READMEs write it (0096), and a GraphQL recipe behind the site's gateway with a visitor's token. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { Call, Definition } from '../../../definition/src/index.ts';
import { loadDefinition } from '../../../definition/src/index.ts';
import { applyOverlay, check } from '../../../check/src/index.ts';
import { createGateway } from '../../../gateway/src/index.ts';
import type { GatewayConnector, GatewayContract } from '../../../gateway/src/index.ts';
import { contractFiles } from '../../../generate/src/contract.ts';
import { ApolloClient, gql, HttpLink, InMemoryCache } from '@apollo/client';
import { apolloConnector } from '../../../../recipes/api-apollo/connector.ts';
import { graphqlConnector } from '../../../../recipes/api-graphql/connector.ts';
import type { GraphQLCall } from '../../../../recipes/api-graphql/connector.ts';
import { startServer } from './graphql-server.ts';

const ROOT = join(import.meta.dir, '..', '..', '..', '..');
const TOKEN = 'example-visitor-token';
const SITE = 'https://site.example';

/** The cards in a README's JSON block, exactly as written. */
function cardsIn(recipe: string): Record<string, Call> {
  const text = readFileSync(join(ROOT, 'recipes', recipe, 'README.md'), 'utf8');
  const block = [...text.matchAll(/```json\n([\s\S]*?)```/g)][0]?.[1] ?? '';
  return JSON.parse(`{${block}}`) as Record<string, Call>;
}

const withShop = (calls: Record<string, Call>, session: boolean): Definition =>
  applyOverlay(loadDefinition(join(ROOT, 'definition')), {
    ...(session ? { providers: { 'company-id': { name: 'company-id', kind: 'provider', purpose: 'Signs a visitor in.', targets: { server: 'company-id.ts' } } }, providerSources: { 'company-id': { server: 'export const token = async () => undefined;\nexport const refresh = async () => undefined;\nexport const signOut = async () => undefined;\n' } } } : {}),
    contract: { apis: { shop: { purpose: 'The shop, GraphQL.', base: { $setting: 'shop.url' }, ...(session ? { session: { source: 'provider', provider: 'company-id' } } : {}) } }, calls },
  }, 'test.json');

describe('the GraphQL call card in the READMEs', () => {
  test.each(['api-graphql', 'api-apollo'])('%s: passes the check, with a public API and behind a sign-in', recipe => {
    const cards = cardsIn(recipe);
    expect(cards['books.one']?.backend).toEqual({ api: 'shop', reads: true });
    for (const session of [false, true]) expect(check(withShop(cards, session))).toEqual([]);
  });
});

describe('api-graphql behind the gateway', () => {
  const server = startServer();
  const folder = mkdtempSync(join(tmpdir(), 'ir-graphql-gateway-'));
  /** Everything the connector was handed, and everything that went back to the page. */
  const handed: string[] = [];
  const answered: string[] = [];
  let client: { call(name: string, input?: unknown): Promise<unknown> };

  beforeAll(async () => {
    const definition = withShop(cardsIn('api-graphql'), true);
    for (const file of contractFiles(definition)) {
      mkdirSync(dirname(join(folder, file.path)), { recursive: true });
      writeFileSync(join(folder, file.path), file.content);
    }
    const made = (await import(join(folder, 'contract', 'client.ts'))) as { createClient(options: Readonly<Record<string, unknown>>): typeof client };
    const { GATEWAY_CONTRACT } = (await import(join(folder, 'contract', 'gateway.ts'))) as { GATEWAY_CONTRACT: GatewayContract };
    const calls: Record<string, GraphQLCall> = {
      'books.one': { document: 'query Book($id: ID!) { book(id: $id) { id title } }', pick: data => data['book'] },
      'books.add': { document: 'mutation Add($title: String!) { addBook(title: $title) { id title } }', pick: data => data['addBook'] },
    };
    const endpoint = `${server.url}/graphql`;
    const gateway = createGateway({
      contract: GATEWAY_CONTRACT,
      settings: { 'shop.url': endpoint },
      adapters: { 'company-id': { token: async session => (session === 'good' ? TOKEN : undefined), refresh: async () => undefined, signOut: async () => undefined } },
      connectors: {
        shop: send => {
          const connector = graphqlConnector({ endpoint, calls, fetch: send });
          return request => {
            handed.push(JSON.stringify(request));
            return connector(request);
          };
        },
      },
      clientOf: () => 'one',
      singleCopy: true,
      log: () => undefined,
    });
    client = made.createClient({
      baseUrl: '',
      gateway: `${SITE}/ir-gateway`,
      fetch: async (url: string, init: RequestInit) => {
        const response = await gateway.handle(new Request(url, { ...init, headers: { ...(init.headers as Record<string, string>), origin: SITE, cookie: '__Host-ir-session=good' } }));
        answered.push(JSON.stringify([...response.headers]), await response.clone().text());
        return response;
      },
    });
  });
  afterAll(async () => {
    await server.stop();
    rmSync(folder, { recursive: true, force: true });
  });

  test('a read and a write reach the API with the visitor\'s token, and nothing else has it', async () => {
    expect(await client.call('books.one', { id: '1' })).toEqual({ id: '1', title: 'First' });
    expect(await client.call('books.add', { title: 'Second' })).toEqual({ id: '2', title: 'Second' });
    expect(server.seen.map(one => [one.method, one.headers['authorization']])).toEqual([
      ['POST', `Bearer ${TOKEN}`],
      ['POST', `Bearer ${TOKEN}`],
    ]);
    expect(handed).toHaveLength(2);
    expect(`${handed.join()}${answered.join()}`).not.toContain(TOKEN);
  });
});

describe("a content service read with the site's own token (#90)", () => {
  const SITE_TOKEN = 'example-site-token';
  const BOOK = 'query Book($id: ID!) { book(id: $id) { id title } }';
  const pick = (data: Record<string, unknown>): unknown => {
    const { id, title } = data['book'] as { id: string; title: string };
    return { id, title };
  };
  const server = startServer();
  afterAll(() => server.stop());

  /** Asks the gateway for one book, with the given connector for the service. */
  const ask = (cms: GatewayConnector, input: unknown = { id: '1' }): Promise<Response> => {
    const gateway = createGateway({
      contract: {
        apis: { cms: { purpose: 'Content.', base: { $setting: 'cms.url' }, session: { source: 'site-token', token: { $secret: 'cms.token' } } } },
        calls: { 'cms.book': { purpose: 'One book.', backend: { api: 'cms', reads: true }, takes: { type: 'object', properties: { id: { type: 'string' } } }, returns: { type: 'object' } } },
        providers: [],
      },
      settings: { 'cms.url': `${server.url}/graphql` },
      secrets: { 'cms.token': SITE_TOKEN },
      connectors: { cms },
      clientOf: () => 'one',
      singleCopy: true,
      log: () => undefined,
    });
    return gateway.handle(new Request(`${SITE}/ir-gateway/call/cms.book`, { method: 'POST', headers: { 'content-type': 'application/json', origin: SITE }, body: JSON.stringify({ input }) }));
  };
  const plain = (document: string, useGet: boolean): GatewayConnector => send => graphqlConnector({ endpoint: `${server.url}/graphql`, calls: { 'cms.book': { document, pick } }, fetch: send, useGet });
  const apollo: GatewayConnector = send =>
    apolloConnector({
      client: new ApolloClient({ link: new HttpLink({ uri: `${server.url}/graphql`, fetch: send as unknown as typeof fetch, useGETForQueries: true }), cache: new InMemoryCache() }),
      calls: { 'cms.book': { document: gql(BOOK), pick } },
    });

  test.each([['api-graphql', plain(BOOK, true)], ['api-apollo', apollo]] as const)('%s reads by GET, with the token added by the gateway', async (_name, connector) => {
    const before = server.seen.length;
    const response = await ask(connector);
    const said = await response.text();
    expect(response.status).toBe(200);
    expect(JSON.parse(said)).toEqual({ id: '1', title: 'First' });
    expect(said).not.toContain(SITE_TOKEN);
    expect(server.seen.slice(before).map(one => [one.method, one.headers['authorization'], one.body.variables])).toEqual([['GET', `Bearer ${SITE_TOKEN}`, { id: '1' }]]);
  });

  test('an input with signs of its own stays one variable', async () => {
    const id = '1&query={locked}#?+ é';
    await ask(plain(BOOK, true), { id });
    expect(server.seen.at(-1)?.body).toEqual({ query: BOOK, variables: { id } });
  });

  test('a mutation is refused where the connector is made with useGet', () => {
    const calls = { add: { document: '# adds\n mutation Add { addBook(title: "No") { id } }', pick } };
    expect(() => graphqlConnector({ endpoint: '/graphql', calls, useGet: true })).toThrow('The call "add" is a mutation');
  });

  test('POST never leaves the gateway, and a mutation by GET changes nothing', async () => {
    const before = server.seen.length;
    expect((await ask(plain(BOOK, false))).status).toBe(502);
    expect(server.seen).toHaveLength(before);
    const hidden = 'fragment F on Book { id title } mutation Add { addBook(title: "No") { ...F } }';
    expect((await ask(plain(hidden, true))).ok).toBe(false);
    expect((await ask(plain(BOOK, true), { id: '2' })).ok).toBe(false);
  });
});
