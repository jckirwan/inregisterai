/**
 * Sending a visitor's login or a secret to a new place needs the maintainer (record 0127). Every other change to a call or
 * an API is open to any writer. The rule reads what is sent where, before and after the change.
 */
import { afterAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { mcpServer } from '../src/mcp.ts';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

setDefaultTimeout(120_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];
let registry: Registry;

beforeEach(() => {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-sends-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  registry = new Registry(join(tmp, 'definition'));
});
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const base = (setting = 'cms.url') => ({ $setting: setting });
const token = { Authorization: { $secret: 'cms.token', prefix: 'Bearer ' } };
const cms = (extra: object = {}) => ({ purpose: 'Content.', base: base(), ...extra });
const get = (api: string, extra: object = {}) => ({ purpose: 'Read.', backend: { method: 'GET', path: '/x', api }, returns: { type: 'object' }, ...extra });
const visitor = { session: { source: 'visitor-session' } };
const site = { session: { source: 'site-token', token: { $secret: 'cms.token' } } };

const writer = (change: Change, dryRun = false) => registry.register(change, { who: 'write-key', dryRun });
function open(change: Change): void {
  const answer = writer(change);
  expect(answer.problems.filter(problem => problem.severity === 'error')).toEqual([]);
  expect(answer.accepted).toBe(true);
}
function owner(change: Change): void {
  const answer = registry.register(change, { who: 'owner', maintainer: true });
  expect(answer.problems.filter(problem => problem.severity === 'error')).toEqual([]);
  expect(answer.accepted).toBe(true);
}
/** Refused to a writer, dry run too, with nothing written, and open to the maintainer. */
function needsOwner(change: Change, ...says: string[]): void {
  const version = registry.version;
  for (const dryRun of [true, false]) {
    const answer = writer(change, dryRun);
    expect(answer.accepted).toBe(false);
    expect(answer.written).toEqual([]);
    expect(answer.problems.map(problem => problem.code)).toContain('IR906');
    const said = answer.problems.map(problem => `${problem.message} ${problem.fix}`).join('\n');
    for (const word of [...says, 'maintainer']) expect(said).toContain(word);
  }
  expect(registry.version).toBe(version);
  expect(registry.register(change, { maintainer: true, dryRun: true }).accepted).toBe(true);
}

describe('a new place for a login or a secret', () => {
  test('a public API and its calls are open to any writer', () => {
    open({ apis: { cms: cms() }, calls: { 'cms.one': get('cms') } });
    open({ apis: { cms: cms({ base: base('other.url') }) } });
    open({ calls: { 'cms.one': null }, apis: { cms: null } });
  });

  test("an API that takes the visitor's login", () => needsOwner({ apis: { cms: cms(visitor) } }, '"cms"', 'login'));
  test('an API that takes a token', () => needsOwner({ apis: { cms: cms(site) } }, '"cms"', '"cms.token"'));
  test('an API with a secret header', () => needsOwner({ apis: { cms: cms({ headers: token }) } }, '"cms"', '"cms.token"'));
  test('a call with a secret header', () => {
    open({ apis: { cms: cms() } });
    needsOwner({ calls: { 'cms.one': get('cms', { headers: token }) } }, '"cms"', '"cms.token"');
  });
  test("a call to the app's own backend with a secret header", () => {
    needsOwner({ calls: { 'own.one': { purpose: 'Read.', backend: { method: 'GET', path: '/v2/pricing/plans' }, headers: token, returns: { items: [{ name: 'string' }] } } } }, 'own backend', '"cms.token"');
  });

  test('once it is there, other changes to it are open, and so is taking it away', () => {
    owner({ apis: { cms: cms({ ...visitor, headers: token }) }, calls: { 'cms.one': get('cms') } });
    open({ apis: { cms: cms({ ...visitor, headers: token, purpose: 'Words.' }) }, calls: { 'cms.two': get('cms', { headers: token }) } });
    open({ apis: { cms: cms({ session: { source: 'visitor-session', header: 'X-Session', prefix: '' }, headers: token }) } });
    open({ calls: { 'cms.two': null } });
    open({ apis: { cms: cms() } });
  });

  test('another address setting is a new place', () => {
    owner({ apis: { cms: cms(visitor) } });
    needsOwner({ apis: { cms: cms({ ...visitor, base: base('other.url') }) } }, '"other.url"');
  });

  test('another login from a provider is something new to send', () => {
    owner({ apis: { cms: cms(site) } });
    needsOwner({ apis: { cms: cms(visitor) } }, 'login');
  });

  test('a call with a secret moved to another API', () => {
    owner({ apis: { cms: cms(), other: cms({ base: base('other.url') }) }, calls: { 'cms.one': get('cms', { headers: token }) } });
    needsOwner({ calls: { 'cms.one': get('other', { headers: token }) } }, '"other"');
  });

  test('an API removed in one change and added back in another', () => {
    owner({ apis: { cms: cms(visitor) } });
    open({ apis: { cms: null } });
    needsOwner({ apis: { cms: cms(visitor) } }, '"cms"');
  });

  test('MCP says who can do it', async () => {
    const [near, far] = InMemoryTransport.createLinkedPair();
    await mcpServer(registry, '0.0.0').connect(far);
    const client = new Client({ name: 'sends-test', version: '0.0.0' });
    await client.connect(near);
    const tool = (await client.listTools()).tools.find(one => one.name === 'register');
    expect(tool?.description).toContain('IR906');
    const answer = await client.callTool({ name: 'register', arguments: { apis: { cms: cms(visitor) } } });
    const said = (answer.content as { text?: string }[]).map(part => part.text).join('\n');
    for (const word of ['IR906', 'ask your person', 'the rest']) expect(said).toContain(word);
  });
});
