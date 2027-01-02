/** Recipes that are code for the site to add: kind "api" and kind "sign-in" (#237). */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { findCodeRecipes, loadCodeRecipes, readCodeRecipe } from '../src/code-recipes.ts';
import type { CodeRecipe } from '../src/code-recipes.ts';
import { loadRecipes } from '../src/recipes.ts';
import { Registry } from '../src/registry.ts';
import { startLive } from '../src/live.ts';
import { mcpServer } from '../src/mcp.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const FIXTURES = join(import.meta.dir, 'fixtures', 'code-recipes');
const scratch = mkdtempSync(join(tmpdir(), 'inregister-code-recipes-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe('every recipe folder is held to the shape of its kind', () => {
  const CARD_FIELDS = ['name', 'matches', 'parity', 'reason', 'notes', 'uses', 'wiring'];
  const CARD_MATCH_FIELDS = ['library', 'libraryName', 'tag', 'other', 'component', 'importFrom', 'page', 'props', 'events', 'parity', 'reason', 'screenshots', 'swap'];
  const folders = [join(ROOT, 'recipes'), FIXTURES].flatMap(root => readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => [entry.name, join(root, entry.name)] as const));

  test.each(folders)('%s', (name, folder) => {
    const file = JSON.parse(readFileSync(join(folder, 'recipe.json'), 'utf8')) as Record<string, unknown> & { matches: Record<string, unknown>[] };
    expect(file['name']).toBe(name);
    if (file['kind'] === undefined) {
      expect(name.startsWith('api-') || name.startsWith('sign-in-')).toBe(false);
      expect(Object.keys(file).filter(key => !CARD_FIELDS.includes(key))).toEqual([]);
      for (const match of file.matches) expect(Object.keys(match).filter(key => !CARD_MATCH_FIELDS.includes(key))).toEqual([]);
      // A recipe may hold only swap rules for migrating, and then has no card.
      expect(existsSync(join(folder, 'blocks', `${name}.json`)) || file.matches.every(match => match['swap'] !== undefined)).toBe(true);
      return;
    }
    const read = readCodeRecipe(folder);
    expect('problems' in read ? read.problems : []).toEqual([]);
    expect(existsSync(join(folder, 'blocks'))).toBe(false);
    expect(readFileSync(join(folder, 'README.md'), 'utf8').trimEnd().split('\n').length).toBeLessThan(80);
  });
});

/** A copy of the GraphQL fixture with some of recipe.json changed. */
function broken(name: string, change: Record<string, unknown>): string {
  const folder = join(scratch, name, 'api-graphql');
  cpSync(join(FIXTURES, 'api-graphql'), folder, { recursive: true });
  const file = join(folder, 'recipe.json');
  writeFileSync(file, JSON.stringify({ ...(JSON.parse(readFileSync(file, 'utf8')) as object), ...change }));
  return folder;
}
const problemsOf = (folder: string): string => {
  const read = readCodeRecipe(folder);
  return 'problems' in read ? read.problems.join('\n') : '';
};

describe('a file is read only from inside its recipe folder', () => {
  writeFileSync(join(scratch, 'outside.ts'), 'export const outside = 1;\n');

  test.each([
    ['up', '../../outside.ts'],
    ['up-inside', 'sub/../../../outside.ts'],
    ['absolute', join(scratch, 'outside.ts')],
    ['backslash', '..\\..\\outside.ts'],
    ['missing', 'nope.ts'],
  ])('refuses %s', (name, path) => {
    const folder = broken(name, { files: [path] });
    expect(problemsOf(folder)).toContain('files');
    expect(loadCodeRecipes(join(folder, '..'))).toEqual([]);
  });

  test('refuses a link to a file, and a link to a folder', () => {
    const file = broken('link-file', { files: ['out.ts'] });
    symlinkSync(join(scratch, 'outside.ts'), join(file, 'out.ts'));
    expect(problemsOf(file)).toContain('files');
    const folder = broken('link-folder', { files: ['out/outside.ts'] });
    symlinkSync(scratch, join(folder, 'out'));
    expect(problemsOf(folder)).toContain('files');
  });

  test('refuses a README or a whole recipe folder that is a link', () => {
    const folder = broken('link-readme', {});
    rmSync(join(folder, 'README.md'));
    symlinkSync(join(scratch, 'outside.ts'), join(folder, 'README.md'));
    expect(problemsOf(folder)).toContain('README.md');
    mkdirSync(join(scratch, 'link-recipe'));
    symlinkSync(join(FIXTURES, 'api-graphql'), join(scratch, 'link-recipe', 'api-graphql'));
    expect(loadCodeRecipes(join(scratch, 'link-recipe'))).toEqual([]);
  });

  test('refuses a field it does not know, a name of the wrong kind, and a measured parity', () => {
    expect(problemsOf(broken('field', { scripts: {} }))).toContain('scripts');
    expect(problemsOf(broken('kind', { kind: 'sign-in' }))).toContain('name');
    expect(problemsOf(broken('parity', { parity: { visual: 1, behaviourDiffs: 0 } }))).toContain('parity');
  });

  test('a card recipe loader leaves these alone', () => {
    expect(loadRecipes(FIXTURES)).toEqual([]);
  });
});

describe('a search by library or by plain need', () => {
  const made = (name: string, libraries: string[], purpose: string): CodeRecipe => ({
    name, kind: name.startsWith('api-') ? 'api' : 'sign-in', purpose, matches: libraries.map(library => ({ library, importFrom: library })), reason: 'Draws nothing.', readme: '', files: [],
  });
  const recipes = [
    made('api-graphql', ['@apollo/client', 'graphql'], 'Sends contract calls through a GraphQL client.'),
    made('api-redux', ['@reduxjs/toolkit'], 'Sends contract calls through a Redux store.'),
    made('api-laravel', ['axios'], "Sends contract calls to a Laravel app with its cross-site token."),
    made('sign-in-oidc', ['openid-client'], 'Signs a visitor in with any OpenID Connect provider, such as Microsoft Entra ID.'),
    made('sign-in-saml', ['@node-saml/node-saml'], 'Signs a visitor in with a SAML identity provider, such as Shibboleth.'),
  ];

  test.each([
    ['GraphQL', 'api-graphql'],
    ['@apollo/client', 'api-graphql'],
    ['Apollo', 'api-graphql'],
    ['Redux', 'api-redux'],
    ['redux toolkit', 'api-redux'],
    ['Laravel', 'api-laravel'],
    ['axios', 'api-laravel'],
    ['sign in with Microsoft', 'sign-in-oidc'],
    ['SAML', 'sign-in-saml'],
    ['Shibboleth', 'sign-in-saml'],
    ['api-redux', 'api-redux'],
  ])('%s gives %s first', (query, name) => {
    expect(findCodeRecipes(recipes, query)[0]?.name).toBe(name);
  });

  test('a search for a block names none of them', () => {
    for (const query of ['dialog', 'button', 'data table', 'download link', 'state', 'tabs', 'form field', 'search box', 'user menu']) expect([query, findCodeRecipes(recipes, query).map(one => one.name)]).toEqual([query, []]);
  });
});

describe('through MCP over HTTP', () => {
  let client: Client;
  let server: Awaited<ReturnType<typeof startLive>>;
  let registry: Registry;

  beforeAll(async () => {
    for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(scratch, 'site', folder), { recursive: true });
    for (const name of ['api-graphql', 'sign-in-oidc']) cpSync(join(FIXTURES, name), join(scratch, 'site', 'recipes', name), { recursive: true });
    registry = new Registry(join(scratch, 'site', 'definition'));
    server = await startLive(registry, { port: 0, draw: () => Promise.resolve(''), blocksCss: () => '', mcp: () => mcpServer(registry, '0.0.0') });
    client = new Client({ name: 'code-recipes-test', version: '0.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${server.port}/mcp`)));
  });
  afterAll(async () => {
    await client?.close();
    await server?.close();
  });

  const call = async (name: string, args: Record<string, unknown>): Promise<{ text: string; isError: boolean }> => {
    const answer = await client.callTool({ name, arguments: args });
    return { text: answer.content.map(part => (part.type === 'text' ? part.text : '')).join('\n'), isError: answer.isError === true };
  };

  test('find says what kind it is, and does not offer it as a block', async () => {
    const graphql = (await call('find', { query: 'GraphQL' })).text;
    expect(graphql).toContain('Recipes for your own code');
    expect(graphql).toContain('- api-graphql (api recipe):');
    expect(graphql).not.toMatch(/^api-graphql {2}\(/m);
    expect((await call('find', { query: 'sign in with Microsoft' })).text).toContain('- sign-in-oidc (sign-in recipe):');
  });

  test('get gives the purpose, the README, each file with its place, and the createClient call', async () => {
    const said = (await call('get', { names: ['api-graphql'] })).text;
    expect(said).toContain('api-graphql: an api recipe');
    expect(said).toContain('Sends contract calls through a GraphQL client');
    expect(said).toContain('# GraphQL connector');
    expect(said).toContain('src/api/graphql/connector.ts');
    expect(said).toContain('export function graphqlConnector');
    expect(said).toContain('createClient({ baseUrl, connector })');
    expect(said).toContain('createClient({ baseUrl, connectors: {');
    expect(said).toContain('never runs, imports or registers');
  });

  test('get says a sign-in recipe runs on the server', async () => {
    const said = (await call('get', { names: ['sign-in-oidc'] })).text;
    expect(said).toContain('sign-in-oidc: a sign-in recipe');
    expect(said).toContain('server/sign-in/oidc/adapter/oidc.ts');
    expect(said).toContain('export function oidcToken');
    expect(said).toContain('nothing goes on createClient');
  });

  test.each([
    ['api', { name: 'api-graphql', kind: 'api' }],
    ['sign-in', { name: 'sign-in-oidc', kind: 'sign-in' }],
    ['no kind', { name: 'sign-in-oidc' }],
  ])('register refuses one sent as a card (%s), writes nothing and keeps the version', async (_label, card) => {
    const version = registry.version;
    const answer = registry.register({ cards: [card] }, { maintainer: true });
    expect(answer.accepted).toBe(false);
    expect(answer.written).toEqual([]);
    expect(registry.version).toBe(version);
    const said = (await call('register', { cards: [card] })).text;
    expect(said).toContain('code for the site to add');
    expect(said).toContain('Use get');
  });
});
