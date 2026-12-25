/** The GraphQL call card as the READMEs write it (0096), and a GraphQL recipe behind the site's gateway with a visitor's token. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { Call, Definition } from '../../../definition/src/index.ts';
import { loadDefinition } from '../../../definition/src/index.ts';
import { applyOverlay, check } from '../../../check/src/index.ts';
import { createGateway } from '../../../gateway/src/index.ts';
import type { GatewayContract } from '../../../gateway/src/index.ts';
import { contractFiles } from '../../../generate/src/contract.ts';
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
