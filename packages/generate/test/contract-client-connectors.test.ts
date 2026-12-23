import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { contractFiles } from '../src/contract.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));

/** The sample, with a public API, one whose token a gateway adds, and a call to each. */
function definition(): Definition {
  const returns = { type: 'object' };
  return {
    ...SAMPLE,
    contract: {
      ...SAMPLE.contract,
      apis: {
        shop: { purpose: 'The shop.', base: { $setting: 'shop.url' }, headers: { 'X-Key': { $secret: 'shop.key' } } },
        account: { purpose: 'The account service.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } },
      },
      calls: {
        ...SAMPLE.contract.calls,
        'shop.books': { purpose: 'Books.', backend: { method: 'GET', path: '/{shelf}/books', api: 'shop' }, fixed: { order: 'title' }, takes: { type: 'object', properties: { shelf: { type: 'string' }, page: { type: 'integer' } }, required: ['shelf'] }, returns },
        'shop.find': { purpose: 'Finds books, with GraphQL.', backend: { api: 'shop', reads: true }, takes: { type: 'object', properties: { words: { type: 'string' } } }, returns },
        'account.find': { purpose: 'My books, with GraphQL.', backend: { api: 'account', reads: true }, returns },
        'account.me': { purpose: 'Me.', backend: { method: 'GET', path: '/me', api: 'account' }, returns },
      },
    },
  } as unknown as Definition;
}

type Request = { readonly name: string; readonly signal?: AbortSignal; readonly input: unknown };
type Connector = (request: Request) => Promise<unknown>;
interface Client {
  ApiError: new (call: string, status: number) => Error;
  createClient(options: Readonly<Record<string, unknown>>): { call(name: string, input?: unknown, init?: { signal?: AbortSignal }): Promise<unknown> };
}

let dir = '';
let client: Client;
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ir-client-connectors-'));
  for (const file of contractFiles(definition())) writeFileSync(join(dir, file.path.replace('contract/', '')), file.content);
  client = (await import(join(dir, 'client.ts'))) as Client;
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const given = { settings: { 'shop.url': 'https://shop.example' }, secrets: { 'shop.key': 'example-secret' } };
const noFetch = (() => Promise.reject(new Error('fetch was used'))) as unknown as typeof fetch;
const recorder = (): { connector: Connector; seen: Request[] } => {
  const seen: Request[] = [];
  return { seen, connector: async request => (seen.push(request), { by: 'the connector' }) };
};

describe('a connector', () => {
  test("for the app's own backend is given the whole request, and its answer is the answer", async () => {
    const { connector, seen } = recorder();
    const api = client.createClient({ baseUrl: 'https://own', fetch: noFetch, connector });
    expect(await api.call('team.invite', { email: 'a@b.c' })).toEqual({ by: 'the connector' });
    expect(seen).toEqual([{ name: 'team.invite', method: 'POST', url: 'https://own/v2/team/invitations', headers: { 'content-type': 'application/json' }, body: '{"email":"a@b.c"}', input: { email: 'a@b.c' } } as Request]);
  });

  test('for another API is given what fills the path and the fixed values too', async () => {
    const { connector, seen } = recorder();
    const signal = new AbortController().signal;
    await client.createClient({ baseUrl: '', fetch: noFetch, connectors: { shop: connector }, ...given }).call('shop.books', { shelf: 'top', page: 2 }, { signal });
    expect(seen).toEqual([{ name: 'shop.books', api: 'shop', method: 'GET', url: 'https://shop.example/top/books?page=2&order=title', headers: { 'X-Key': 'example-secret' }, input: { shelf: 'top', page: 2, order: 'title' }, signal } as Request]);
  });

  test('is used only for its own API: every other call is sent as before', async () => {
    const sent: string[] = [];
    const { connector, seen } = recorder();
    const send = (async (url: string) => (sent.push(url), Response.json({ by: 'fetch' }))) as unknown as typeof fetch;
    const options = { baseUrl: 'https://own', fetch: send, ...given };
    await client.createClient({ ...options, connectors: { shop: connector } }).call('plans.list');
    await client.createClient({ ...options, connector }).call('shop.books', { shelf: 'top' });
    expect(seen).toEqual([]);
    expect(sent).toEqual(['https://own/v2/pricing/plans', 'https://shop.example/top/books?order=title']);
  });

  test('that throws a status gives an ApiError; anything else is passed on as it is', async () => {
    const failing = (problem: unknown) => client.createClient({ baseUrl: '', connector: () => Promise.reject(problem) }).call('plans.list').catch((caught: unknown) => caught);
    // What was thrown is kept as the cause, so the site can read the rest of a refusal.
    const thrown = { status: 422, errors: { email: ['taken'] } };
    const refused = (await failing(thrown)) as Error;
    expect(refused.cause).toBe(thrown);
    expect(refused.message).toBe('The call "plans.list" failed with status 422.');
    expect(refused).toBeInstanceOf(client.ApiError);
    expect(refused).toMatchObject({ call: 'plans.list', status: 422 });
    const network = new Error('no network');
    expect(await failing(network)).toBe(network);
  });

  test('is not asked once the caller has stopped', async () => {
    const { connector, seen } = recorder();
    const call = client.createClient({ baseUrl: '', connector }).call('plans.list', undefined, { signal: AbortSignal.abort() });
    await expect(call).rejects.toMatchObject({ name: 'AbortError' });
    expect(seen).toEqual([]);
  });

  test('for an API the contract does not have is refused', () => {
    for (const name of ['nowhere', 'constructor']) expect(() => client.createClient({ baseUrl: '', connectors: { [name]: recorder().connector } })).toThrow(`names the API "${name}", which contract/apis.json does not have`);
  });

  test('for an API whose token a gateway adds is refused, and its calls still go to the gateway', async () => {
    const { connector, seen } = recorder();
    expect(() => client.createClient({ baseUrl: '', connectors: { account: connector } })).toThrow('takes a token that only the gateway holds');
    const sent: string[] = [];
    const send = (async (url: string) => (sent.push(url), Response.json({}))) as unknown as typeof fetch;
    await client.createClient({ baseUrl: '', gateway: '/ir-gateway', fetch: send, connector }).call('account.me');
    expect(sent).toEqual(['/ir-gateway/call/account.me']);
    expect(seen).toEqual([]);
  });
});

describe('a call that names only its API', () => {
  test("is given to the connector as its whole input, for the API's address", async () => {
    const { connector, seen } = recorder();
    await client.createClient({ baseUrl: '', fetch: noFetch, connectors: { shop: connector }, ...given }).call('shop.find', { words: 'sea' });
    expect(seen).toEqual([{ name: 'shop.find', api: 'shop', method: 'POST', url: 'https://shop.example', headers: { 'X-Key': 'example-secret', 'content-type': 'application/json' }, body: '{"words":"sea"}', input: { words: 'sea' } } as Request]);
  });

  test('is never guessed at: with no connector it is refused by name, and nothing is sent', async () => {
    await expect(client.createClient({ baseUrl: '', fetch: noFetch, ...given }).call('shop.find', {})).rejects.toThrow('The call "shop.find" has no method and path, so it needs a connector for the API "shop"');
  });

  test('goes to the gateway by its name when its token is there', async () => {
    const sent: string[] = [];
    const send = (async (url: string) => (sent.push(url), Response.json({}))) as unknown as typeof fetch;
    await client.createClient({ baseUrl: '', gateway: '/ir-gateway', fetch: send }).call('account.find');
    expect(sent).toEqual(['/ir-gateway/call/account.find']);
  });
});

describe('a success with no body', () => {
  test.each([
    ['a 204', () => new Response(null, { status: 204 })],
    ['a 200 with nothing in it', () => new Response('')],
  ])('%s is an empty answer', async (_name, make) => {
    const send = (async () => make()) as unknown as typeof fetch;
    const api = client.createClient({ baseUrl: '', gateway: '/ir-gateway', fetch: send });
    expect(await api.call('plans.list')).toEqual({});
    expect(await api.call('account.me')).toEqual({});
  });
  test('from a connector is one too, and a null is still a null', async () => {
    for (const [value, answer] of [[undefined, {}], [null, null]]) expect(await client.createClient({ baseUrl: '', connector: async () => value }).call('plans.list')).toEqual(answer as never);
  });
  test('a body that is not JSON is still an error', async () => {
    await expect(client.createClient({ baseUrl: '', fetch: (async () => new Response('<p>')) as unknown as typeof fetch }).call('plans.list')).rejects.toThrow();
  });
});

test("the client's types are the ones recipes are written against, and a wrong API name is a type error", () => {
  const web = join(ROOT, 'packages', 'web', 'src', 'contract', 'connector.ts');
  writeFileSync(
    join(dir, 'use.ts'),
    [
      `import type { Connector as Recipe, ConnectorRequest as RecipeRequest } from ${JSON.stringify(web)};`,
      "import { createClient } from './client.ts';",
      "import type { Connector, ConnectorRequest } from './client.ts';",
      'type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;',
      'export const same: [Same<Connector, Recipe>, Same<ConnectorRequest, RecipeRequest>] = [true, true];',
      'declare const recipe: Recipe;',
      "createClient({ baseUrl: '', connector: recipe, connectors: { shop: recipe } });",
      '// @ts-expect-error there is no such API',
      "createClient({ baseUrl: '', connectors: { nowhere: recipe } });",
      '// @ts-expect-error its token is the gateway\'s',
      "createClient({ baseUrl: '', connectors: { account: recipe } });",
    ].join('\n'),
  );
  const flags = ['--noEmit', '--strict', '--exactOptionalPropertyTypes', '--allowImportingTsExtensions', '--target', 'ES2022', '--module', 'ESNext', '--moduleResolution', 'bundler', '--lib', 'ES2022,DOM', '--skipLibCheck'];
  const run = Bun.spawnSync([join(ROOT, 'node_modules', '.bin', 'tsc'), ...flags, join(dir, 'use.ts')], { stdout: 'pipe', stderr: 'pipe' });
  expect(run.stdout.toString()).toBe('');
  expect(run.exitCode).toBe(0);
});
