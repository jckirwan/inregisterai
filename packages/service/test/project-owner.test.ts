/**
 * A project's owners (record 0058): a signed-in login named on one project passes the owner rules (IR901, IR902, IR903,
 * IR905) on that project only. Never on the shared registry, never on another project, and a key alone never does.
 */
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { createHash, randomBytes } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { libraryFiles } from '../../release/src/library.ts';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Projects, PROJECT_PREFIX } from '../src/projects.ts';
import type { ProjectsOptions } from '../src/projects.ts';
import { CALLS_A_MINUTE } from '../src/gateway.ts';
import { Registry } from '../src/registry.ts';
import { projectAccess, startLiveFor } from '../src/serve.ts';
import { MemoryAuthStore, MemoryStore } from '../src/store.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const HOST = 'demo.example';
const BASE = `https://${HOST}`;
const ADMIN = `admin-${randomBytes(12).toString('hex')}`;
const GITHUB_SECRET = 'github-client-secret-for-tests';
const REDIRECT = 'http://localhost:8765/callback';
/** Every login here may write. Only maya is a maintainer of the shared registry. */
const WRITERS = ['alice', 'bob', 'maya'];
const IDS: Record<string, number> = { alice: 1001, bob: 1002, maya: 2001 };
const MAINTAINERS = ['maya:2001'];

const made: string[] = [];
let mainLive: Live;
let store: MemoryStore;
let scratch = '';
let library = '';
let brandCss = '';
const codes = new Map<string, { login: string; id: number }>();

interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

/** Each call comes from its own address, so the counts of wrong tries do not run into each other. */
function send(path: string, options: { method?: string; bearer?: string; body?: string; type?: string; headers?: Record<string, string> } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = {
      host: HOST,
      'x-forwarded-for': `10.${randomBytes(1)[0]}.${randomBytes(1)[0]}.${randomBytes(1)[0]}`,
      accept: 'application/json, text/event-stream',
      ...(options.bearer === undefined ? {} : { authorization: `Bearer ${options.bearer}` }),
      ...(options.body === undefined ? {} : { 'content-type': options.type ?? 'application/json' }),
      ...options.headers,
    };
    const req = request({ host: '127.0.0.1', port: mainLive.port, path, method: options.method ?? 'GET', headers }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

/** A stand-in for GitHub: an approved code is swapped for a token, and the token for the account. */
const fakeFetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
  const url = String(input);
  if (url === 'https://github.com/login/oauth/access_token') {
    const body = JSON.parse(String(init?.body)) as { code: string; client_secret: string };
    const who = codes.get(body.code);
    if (who === undefined || body.client_secret !== GITHUB_SECRET) return Response.json({ error: 'bad_verification_code' });
    codes.delete(body.code);
    return Response.json({ access_token: `gho_${who.login}:${who.id}` });
  }
  if (url === 'https://api.github.com/user') {
    const header = (init?.headers as Record<string, string> | undefined)?.['authorization'] ?? '';
    const [login, id] = header.replace('Bearer gho_', '').split(':');
    return Response.json({ login, id: Number(id) });
  }
  return new Response('not found', { status: 404 });
}) as typeof fetch;

/** The whole sign-in for one login, as an AI tool does it. Returns the access token. */
async function signIn(login: string): Promise<string> {
  const registered = await send('/register', { method: 'POST', body: JSON.stringify({ redirect_uris: [REDIRECT], client_name: 'Test tool' }) });
  const clientId = (JSON.parse(registered.body) as { client_id: string }).client_id;
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const query = new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: REDIRECT, code_challenge: challenge, code_challenge_method: 'S256', state: 's' });
  const page = await send(`/authorize?${query.toString()}`);
  const field = (name: string): string => new RegExp(`name="${name}" value="([^"]*)"`).exec(page.body)?.[1] ?? '';
  const cookie = String(page.headers['set-cookie'] ?? '').split(';')[0] ?? '';
  const approved = await send('/authorize/decision', { method: 'POST', type: 'application/x-www-form-urlencoded', headers: { cookie }, body: new URLSearchParams({ request: field('request'), csrf: field('csrf'), decision: 'approve' }).toString() });
  const state = new URL(String(approved.headers['location'])).searchParams.get('state') ?? '';
  const code = randomBytes(8).toString('hex');
  codes.set(code, { login, id: IDS[login] ?? 0 });
  const back = await send(`/oauth/github/callback?code=${code}&state=${encodeURIComponent(state)}`);
  const ours = new URL(String(back.headers['location'])).searchParams.get('code') ?? '';
  const token = await send('/token', { method: 'POST', type: 'application/x-www-form-urlencoded', body: new URLSearchParams({ grant_type: 'authorization_code', code: ours, redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier }).toString() });
  expect(token.status).toBe(200);
  return (JSON.parse(token.body) as { access_token: string }).access_token;
}

/** Calls `register` on an MCP door and gives back what it said. */
async function register(path: string, bearer: string, change: Record<string, unknown>): Promise<string> {
  const answer = await send(path, { method: 'POST', bearer, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'register', arguments: change } }) });
  return answer.body;
}

const version = async (path: string, bearer?: string): Promise<number> => (JSON.parse((await send(path, bearer === undefined ? {} : { bearer })).body) as { version: number }).version;

function projectsOptions(auth: Parameters<typeof projectAccess>[0]['auth'], root: string): ProjectsOptions {
  return {
    root,
    library,
    brand: { id: 'a', name: 'Calm and corporate', css: brandCss },
    store,
    hosts: [HOST],
    behindProxy: true,
    ...projectAccess({ writeKey: ADMIN, auth, maintainers: () => MAINTAINERS }),
    start: (projectRegistry, project) => startLiveFor(projectRegistry, SOURCE_LIVE, { attach: true, behindProxy: true, urlPrefix: `/p/${project.name}`, version: '0.7.0', public: { hosts: [HOST], writeKeyHash: project.keyHash, owner: project.owner } }),
  };
}

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'inregister-project-owner-'));
  made.push(scratch);
  cpSync(join(ROOT, 'definition'), join(scratch, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(scratch, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(scratch, 'recipes'), { recursive: true });
  for (const file of readdirSync(join(scratch, 'definition'), { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.json') || name.endsWith('.ts'))) {
    const path = join(scratch, 'definition', file);
    writeFileSync(path, readFileSync(path, 'utf8').replaceAll('../../packages/', `${ROOT}/packages/`));
  }
  const root = join(scratch, 'definition');
  library = join(scratch, 'library');
  for (const file of libraryFiles(loadDefinition(join(ROOT, 'definition')), '')) {
    const target = join(scratch, file.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, file.content);
  }
  brandCss = readFileSync(join(root, 'brands', 'a.css'), 'utf8');
  store = new MemoryStore();
  mainLive = await startLiveFor(new Registry(root), SOURCE_LIVE, {
    version: '0.7.0',
    behindProxy: true,
    public: {
      hosts: [HOST],
      writeKey: ADMIN,
      maintainers: () => MAINTAINERS,
      github: { clientId: 'gh-client-id', clientSecret: GITHUB_SECRET, writers: () => WRITERS, store: new MemoryAuthStore(), fetch: fakeFetch },
    },
    extend: async ({ auth }) => {
      const projects = await Projects.open(projectsOptions(auth, join(scratch, 'projects')));
      return { before: (req, res) => projects.before(req, res), beforeUpgrade: (req, socket, head) => projects.beforeUpgrade(req, socket, head), close: () => projects.close() };
    },
  });
});

afterAll(async () => {
  await mainLive.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const keys: Record<string, string> = {};
const tokens: Record<string, string> = {};
const TIERS = { tiers: { always: [] } };
const LOCK = { locks: { 'save-row': { 'save.emphasis': 'Our save buttons keep one look.' } } };
/** A composition of the project's own, made of a released atom with a handle, so a setting on it can be locked. */
const SAVE_ROW = {
  name: 'save-row',
  level: 'molecule',
  kind: 'composition',
  purpose: 'A button that saves, named by a handle so a page can set how it looks.',
  text: { label: { shape: 'plain', required: true, purpose: 'What the button says.' } },
  composition: [{ button: { handle: 'save', label: '@text.label' } }],
};

describe('a project names its owners', () => {
  beforeAll(async () => {
    for (const name of ['acme', 'bolt']) keys[name] = (JSON.parse((await send('/projects', { method: 'POST', bearer: ADMIN, body: JSON.stringify({ name }) })).body) as { key: string }).key;
    for (const login of WRITERS) tokens[login] = await signIn(login);
  });

  test('only a signed-in maintainer names them: never the write key, a project key or another writer', async () => {
    const body = JSON.stringify({ owners: ['alice:1001'] });
    for (const bearer of [ADMIN, keys['acme'] as string, tokens['alice'] as string, tokens['bob'] as string]) {
      expect((await send('/projects/acme/owners', { method: 'PUT', bearer, body })).status).toBe(bearer === keys['acme'] ? 401 : 403);
    }
    expect(JSON.parse((await send('/projects/acme/owners', { bearer: ADMIN })).body)).toEqual({ name: 'acme', owners: [] });
    const set = await send('/projects/acme/owners', { method: 'PUT', bearer: tokens['maya'] as string, body: JSON.stringify({ owners: ['Alice:1001'] }) });
    expect(set.status).toBe(200);
    expect(JSON.parse(set.body)).toEqual({ name: 'acme', owners: ['alice:1001'] });
    expect(JSON.parse((await send('/projects/acme/owners', { bearer: ADMIN })).body)).toEqual({ name: 'acme', owners: ['alice:1001'] });
  });

  test('an owner with no account number, or a body that is not a list, is refused, and an unknown project is not found', async () => {
    for (const owners of [['alice'], 'alice:1001', [7], ['../x:1'], ['alice:0']]) {
      expect((await send('/projects/acme/owners', { method: 'PUT', bearer: tokens['maya'] as string, body: JSON.stringify({ owners }) })).status).toBe(422);
    }
    expect((await send('/projects/nobody/owners', { method: 'PUT', bearer: tokens['maya'] as string, body: JSON.stringify({ owners: [] }) })).status).toBe(404);
  });

  test('the owners are saved with the project, and no key or token is', async () => {
    const saved = (await store.load()).find(file => file.path === `${PROJECT_PREFIX}acme/project.json`);
    expect(JSON.parse(saved?.content ?? '{}')).toMatchObject({ name: 'acme', owners: ['alice:1001'] });
    const all = JSON.stringify(await store.load());
    for (const secret of [keys['acme'], tokens['alice'], tokens['maya']]) expect(all).not.toContain(secret as string);
  });
});

describe('an owner opens their own project by signing in, and no other', () => {
  test('the owner\'s sign-in opens the project in place of its key', async () => {
    expect((await send('/p/acme/health', { bearer: tokens['alice'] as string })).status).toBe(200);
    const ticket = await send('/p/acme/live-ticket', { method: 'POST', bearer: tokens['alice'] as string });
    expect(ticket.status).toBe(200);
  });

  test('a writer who is not named, the shared registry\'s maintainer, and the owner on another project get the same 401 as a wrong key', async () => {
    const wrong = await send('/p/acme/health', { bearer: 'not-a-key' });
    expect(wrong.status).toBe(401);
    for (const [path, bearer] of [['/p/acme/health', tokens['bob']], ['/p/acme/health', tokens['maya']], ['/p/bolt/health', tokens['alice']], ['/p/nobody/health', tokens['alice']]] as const) {
      const answer = await send(path, { bearer: bearer as string });
      expect(answer.status).toBe(401);
      expect(answer.body).toBe(wrong.body);
    }
  });

  test('a project\'s 401 says where an AI tool signs in for it, for any name a project could have', async () => {
    for (const name of ['acme', 'nobody']) {
      const answer = await send(`/p/${name}/mcp`, { method: 'POST', body: '{}' });
      expect(answer.headers['www-authenticate']).toBe(`Bearer resource_metadata="${BASE}/.well-known/oauth-protected-resource/p/${name}/mcp"`);
      const metadata = await send(`/.well-known/oauth-protected-resource/p/${name}/mcp`);
      expect(JSON.parse(metadata.body)).toMatchObject({ resource: `${BASE}/p/${name}/mcp`, authorization_servers: [BASE] });
    }
    expect((await send('/.well-known/oauth-protected-resource/p/Not_A_Name/mcp')).status).toBe(404);
  });
});

describe('the owner rules on a project', () => {
  test('the project key alone is refused at every owner rule, and nothing moves', async () => {
    const before = await version('/p/acme/health', keys['acme']);
    for (const [change, code] of [[TIERS, 'IR901'], [LOCK, 'IR905']] as const) {
      const said = await register('/p/acme/mcp', keys['acme'] as string, change);
      expect(said).toContain(code);
      expect(said).not.toContain('Accepted');
    }
    expect(await version('/p/acme/health', keys['acme'])).toBe(before);
  });

  test('the owner passes them on their own project, through the door and the check', async () => {
    const before = await version('/p/acme/health', keys['acme']);
    const tiers = await register('/p/acme/mcp', tokens['alice'] as string, TIERS);
    expect(tiers).not.toContain('IR901');
    expect(tiers).toContain('Accepted');
    // The check still holds the owner: a lock on a composition the project does not have is refused, and nothing moves.
    const early = await register('/p/acme/mcp', tokens['alice'] as string, LOCK);
    expect(early).not.toContain('IR905');
    expect(early).toContain('IR307');
    expect(await version('/p/acme/health', keys['acme'])).toBe(before + 1);
    // A writer with the key adds the composition; the owner then locks a setting on it.
    expect(await register('/p/acme/mcp', keys['acme'] as string, { cards: [SAVE_ROW] })).toContain('Accepted');
    const lock = await register('/p/acme/mcp', tokens['alice'] as string, LOCK);
    expect(lock).not.toContain('IR905');
    expect(lock).toContain('Accepted');
    expect(await version('/p/acme/health', keys['acme'])).toBe(before + 3);
    // The key cannot lift the owner's lock.
    expect(await register('/p/acme/mcp', keys['acme'] as string, { locks: { 'save-row': null } })).toContain('IR905');
    expect(await version('/p/acme/health', keys['acme'])).toBe(before + 3);
  });

  test('the owner of one project is not the owner of the shared registry', async () => {
    const before = await version('/health');
    for (const [change, code] of [[TIERS, 'IR901'], [LOCK, 'IR905']] as const) {
      const said = await register('/mcp', tokens['alice'] as string, change);
      expect(said).toContain(code);
      expect(said).not.toContain('Accepted');
    }
    expect(await version('/health')).toBe(before);
  });

  test('the write key of the shared registry is never an owner of a project or of the shared registry', async () => {
    expect((await send('/p/acme/health', { bearer: ADMIN })).status).toBe(401);
    expect(await register('/mcp', ADMIN, TIERS)).toContain('IR901');
  });

  test('another project\'s key is refused, and a header a caller sends cannot make them an owner', async () => {
    const before = await version('/p/bolt/health', keys['bolt']);
    const forged = await send('/p/bolt/mcp', {
      method: 'POST',
      bearer: keys['bolt'] as string,
      headers: { 'x-project-owner': 'alice:1001', 'x-inregister-owner': 'alice', cookie: 'owner=alice' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'register', arguments: LOCK } }),
    });
    expect(forged.body).toContain('IR905');
    expect(forged.body).not.toContain('Accepted');
    expect(await version('/p/bolt/health', keys['bolt'])).toBe(before);
  });

  test('taking an owner off stops them at once', async () => {
    expect((await send('/projects/acme/owners', { method: 'PUT', bearer: tokens['maya'] as string, body: JSON.stringify({ owners: [] }) })).status).toBe(200);
    expect((await send('/p/acme/health', { bearer: tokens['alice'] as string })).status).toBe(401);
    expect((await send('/projects/acme/owners', { method: 'PUT', bearer: tokens['maya'] as string, body: JSON.stringify({ owners: ['alice:1001'] }) })).status).toBe(200);
  });

  test('an owner whose account number does not match gets nothing', async () => {
    expect((await send('/projects/bolt/owners', { method: 'PUT', bearer: tokens['maya'] as string, body: JSON.stringify({ owners: ['bob:9999'] }) })).status).toBe(200);
    expect((await send('/p/bolt/health', { bearer: tokens['bob'] as string })).status).toBe(401);
  });
});

describe('after a restart', () => {
  test('the owners come back from the store, and a stored list that is not valid is not used', async () => {
    const copy = new MemoryStore();
    const kept = await store.load();
    await copy.save(kept.map(file => (file.path === `${PROJECT_PREFIX}bolt/project.json` ? { ...file, content: JSON.stringify({ ...(JSON.parse(file.content ?? '{}') as object), owners: ['bob'] }) } : file)));
    const logs: string[] = [];
    const again = await Projects.open({
      ...projectsOptions(undefined, join(scratch, 'projects-again')),
      store: copy,
      log: line => logs.push(line),
      start: async () => ({ dropSubscribers: () => undefined, port: 0, url: '', state: async () => undefined, setContent: async () => undefined, watching: () => 0, heldChanged: () => 0, close: async () => undefined }),
    });
    expect(again.names).toEqual(['acme', 'bolt']);
    expect(again.ownersOf('acme')).toEqual(['alice:1001']);
    expect(again.ownersOf('bolt')).toEqual([]);
    expect(logs.some(line => line.includes('bolt has a stored list of owners that is not valid'))).toBe(true);
    expect(logs.some(line => line.includes('acme has a stored list'))).toBe(false);
    await again.close();
  });
});

describe("a project's gateway tells nothing about which projects exist (0060, security review)", () => {
  const without = (reply: Reply): unknown => ({ status: reply.status, body: reply.body, headers: Object.fromEntries(Object.entries(reply.headers).filter(([name]) => name !== 'date')) });
  const call = (project: string, name: string, from?: string): Promise<Reply> =>
    send(`/p/${project}/gateway/call/${name}`, { method: 'POST', body: JSON.stringify({ input: {} }), headers: from === undefined ? {} : { 'x-forwarded-for': from } });

  test('an unknown project and an unknown call of a known one answer the very same bytes', async () => {
    const unknownProject = await call('no-such-project', 'plans.list');
    const unknownCall = await call('acme', 'no.such.call');
    expect(unknownProject.status).toBe(404);
    expect(without(unknownCall)).toEqual(without(unknownProject));
  });

  test('another method on a known project answers those same bytes (security review 1)', async () => {
    // Which calls the route makes is the registry gateway's isRegistryGatewayCall, proved on real calls in gateway.test.ts.
    const unknownProject = without(await call('no-such-project', 'plans.list'));
    expect(without(await call('acme', 'plans.list'))).toEqual(unknownProject);
    expect(without(await send('/p/acme/gateway/call/plans.list', { method: 'GET' }))).toEqual(without(await send('/p/no-such-project/gateway/call/plans.list', { method: 'GET' })));
    expect(without(await send('/p/acme/gateway/call/plans.list', { method: 'GET' }))).toEqual(unknownProject);
  });

  test('tries count against the caller before any project is looked up', async () => {
    const statuses: number[] = [];
    for (let index = 0; index < CALLS_A_MINUTE + 3; index += 1) statuses.push((await call(`guess-${index}`, 'plans.list', '10.77.0.1')).status);
    expect(statuses.slice(0, CALLS_A_MINUTE).every(status => status === 404)).toBe(true);
    expect(statuses.slice(CALLS_A_MINUTE)).toEqual([429, 429, 429]);
  });
});
