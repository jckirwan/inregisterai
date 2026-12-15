import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { createHash, randomBytes } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import type { IncomingMessage } from 'node:http';
import { join } from 'node:path';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import type { RegistryEvent } from '../src/registry.ts';
import { RateWindow, clientAddress } from '../src/rate.ts';
import { startLiveFor } from '../src/serve.ts';
import { MemoryAuthStore } from '../src/store.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const HOST = 'demo.example';
const BASE = `https://${HOST}`;
const KEY = 'secret-key-123';
const GITHUB_SECRET = 'github-client-secret-xyz';
const REDIRECT = 'http://localhost:8765/callback';
const made: string[] = [];
const lives: Live[] = [];

function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-auth-${crypto.randomUUID().slice(0, 8)}`);
  made.push(tmp);
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  for (const [folder, from, to] of [
    [join(tmp, 'definition', 'blocks'), '"../../packages/', '"../../../../packages/'],
    [join(tmp, 'registered'), "'../../packages/", "'../../../../packages/"],
  ] as const) {
    for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.json') || name.endsWith('.ts'))) {
      const path = join(folder, file);
      const text = readFileSync(path, 'utf8');
      if (text.includes(from)) writeFileSync(path, text.replaceAll(from, to));
    }
  }
  return realpathSync(join(tmp, 'definition'));
}

interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

function send(live: Live, path: string, options: { method?: string; headers?: Record<string, string>; body?: string; ip?: string } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: live.port, path, method: options.method ?? 'GET', headers: { host: HOST, 'x-forwarded-for': options.ip ?? `10.${randomBytes(1)[0]}.${randomBytes(1)[0]}.${randomBytes(1)[0]}`, ...options.headers } }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

/** A stand-in for GitHub: a code that was "approved" for an account is swapped for a token, and the token for the account. */
function fakeGithub(): { fetch: typeof fetch; approve: (login: string, id?: number) => string; calls: string[] } {
  const codes = new Map<string, { login: string; id: number }>();
  const calls: string[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    calls.push(url);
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
  };
  return {
    fetch: impl as typeof fetch,
    calls,
    approve(login, id = 1000 + login.toLowerCase().length) {
      const code = randomBytes(8).toString('hex');
      codes.set(code, { login, id });
      return code;
    },
  };
}

interface Setup {
  live: Live;
  root: string;
  registry: Registry;
  logs: string[];
  github: ReturnType<typeof fakeGithub>;
  writers: string[];
  store: MemoryAuthStore;
  events: RegistryEvent[];
}

async function start(options: { writers?: string[]; writeKey?: string; store?: MemoryAuthStore; noGithub?: boolean; now?: () => number } = {}): Promise<Setup> {
  const root = copySample();
  const registry = new Registry(root);
  const events: RegistryEvent[] = [];
  registry.subscribe(event => events.push(event));
  const logs: string[] = [];
  const github = fakeGithub();
  const writers = options.writers ?? ['Alice'];
  const store = options.store ?? new MemoryAuthStore();
  const live = await startLiveFor(registry, SOURCE_LIVE, {
    behindProxy: true,
    version: '0.5.0',
    log: line => logs.push(line),
    public: {
      hosts: [HOST],
      ...(options.writeKey === undefined ? {} : { writeKey: options.writeKey }),
      ...(options.noGithub === true ? {} : { github: { clientId: 'gh-client-id', clientSecret: GITHUB_SECRET, writers: () => writers, store, fetch: github.fetch, ...(options.now === undefined ? {} : { now: options.now }) } }),
    },
  });
  lives.push(live);
  return { live, root, registry, logs, github, writers, store, events };
}

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const verifierFor = (): { verifier: string; challenge: string } => {
  const verifier = randomBytes(32).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
};

const registerClient = async (live: Live, redirect = REDIRECT): Promise<string> => {
  const reply = await send(live, '/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ redirect_uris: [redirect], client_name: 'Test tool' }) });
  expect(reply.status).toBe(201);
  return (JSON.parse(reply.body) as { client_id: string }).client_id;
};

/** The consent page: its answer, and what the browser must send back with it. */
async function consentFor(setup: Setup, clientId: string, challenge: string, extra: Record<string, string> = {}, redirectUri = REDIRECT): Promise<{ page: Reply; fields: { request: string; csrf: string }; cookie: string }> {
  const query = new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: redirectUri, code_challenge: challenge, code_challenge_method: 'S256', state: 'tool-state', ...extra });
  const page = await send(setup.live, `/authorize?${query.toString()}`);
  const field = (name: string): string => new RegExp(`name="${name}" value="([^"]*)"`).exec(page.body)?.[1] ?? '';
  const cookie = String(page.headers['set-cookie'] ?? '').split(';')[0] ?? '';
  return { page, fields: { request: field('request'), csrf: field('csrf') }, cookie };
}

const decide = (live: Live, fields: Record<string, string>, cookie: string): Promise<Reply> =>
  send(live, '/authorize/decision', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', ...(cookie === '' ? {} : { cookie }) }, body: new URLSearchParams(fields).toString() });

/** Walks the browser's part: authorize, consent, GitHub, callback. Returns the redirect the tool would receive. */
async function signIn(setup: Setup, clientId: string, challenge: string, login: string, extra: Record<string, string> = {}, githubId?: number): Promise<URL> {
  const { page, fields, cookie } = await consentFor(setup, clientId, challenge, extra);
  expect(page.status).toBe(200);
  const approved = await decide(setup.live, { ...fields, decision: 'approve' }, cookie);
  expect(approved.status).toBe(302);
  const github = new URL(String(approved.headers['location']));
  expect(github.origin + github.pathname).toBe('https://github.com/login/oauth/authorize');
  expect(github.searchParams.get('client_id')).toBe('gh-client-id');
  expect(github.searchParams.get('redirect_uri')).toBe(`${BASE}/oauth/github/callback`);
  const state = github.searchParams.get('state') ?? '';
  const back = await send(setup.live, `/oauth/github/callback?code=${setup.github.approve(login, githubId)}&state=${encodeURIComponent(state)}`);
  expect(back.status).toBe(302);
  return new URL(String(back.headers['location']));
}

const tokenRequest = (live: Live, fields: Record<string, string>): Promise<Reply> =>
  send(live, '/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields).toString() });

interface Tokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
}

/** The whole dance for one login. */
async function getTokens(setup: Setup, login = 'alice'): Promise<{ tokens: Tokens; clientId: string }> {
  const clientId = await registerClient(setup.live);
  const { verifier, challenge } = verifierFor();
  const back = await signIn(setup, clientId, challenge, login);
  expect(back.searchParams.get('state')).toBe('tool-state');
  const reply = await tokenRequest(setup.live, { grant_type: 'authorization_code', code: back.searchParams.get('code') ?? '', redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier });
  expect(reply.status).toBe(200);
  return { tokens: JSON.parse(reply.body) as Tokens, clientId };
}

async function rpc(live: Live, method: string, params: unknown, bearer?: string): Promise<{ reply: Reply; message: { result?: Record<string, unknown>; error?: unknown } | undefined }> {
  const reply = await send(live, '/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(bearer === undefined ? {} : { authorization: `Bearer ${bearer}` }) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const data = /^data: (.*)$/m.exec(reply.body)?.[1] ?? (reply.body.trim().startsWith('{') ? reply.body : undefined);
  return { reply, message: data === undefined ? undefined : (JSON.parse(data) as never) };
}

const toolNames = async (live: Live, bearer?: string): Promise<string[]> => {
  const { message } = await rpc(live, 'tools/list', {}, bearer);
  return ((message?.result?.['tools'] ?? []) as { name: string }[]).map(tool => tool.name).sort();
};

const GOOD = { edits: [{ card: 'home-page', at: '0', append: { heading: { rank: 2, text: '#signup.name' } } }] };
const textOf = (message: { result?: Record<string, unknown> } | undefined): string => ((message?.result?.['content'] ?? []) as { text?: string }[]).map(part => part.text ?? '').join('\n');

describe('sign-in: discovery and registration', () => {
  let setup: Setup;
  beforeAll(async () => {
    setup = await start();
  });

  test('the protected resource and the authorization server describe themselves', async () => {
    for (const path of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp']) {
      const reply = await send(setup.live, path);
      expect(reply.status).toBe(200);
      expect(JSON.parse(reply.body)).toMatchObject({ resource: `${BASE}/mcp`, authorization_servers: [BASE] });
    }
    const reply = await send(setup.live, '/.well-known/oauth-authorization-server');
    expect(JSON.parse(reply.body)).toMatchObject({
      issuer: BASE,
      authorization_endpoint: `${BASE}/authorize`,
      token_endpoint: `${BASE}/token`,
      registration_endpoint: `${BASE}/register`,
      code_challenge_methods_supported: ['S256'],
    });
    expect(reply.headers['access-control-allow-origin']).toBe('*');
  });

  test('a tool registers itself and gets a client id', async () => {
    const reply = await send(setup.live, '/register', { method: 'POST', body: JSON.stringify({ redirect_uris: [REDIRECT, 'https://tool.example/cb'], client_name: 'Claude Code' }) });
    expect(reply.status).toBe(201);
    const body = JSON.parse(reply.body) as { client_id: string; redirect_uris: string[]; token_endpoint_auth_method: string };
    expect(body.client_id.length).toBeGreaterThan(20);
    expect(body.redirect_uris).toEqual([REDIRECT, 'https://tool.example/cb']);
    expect(body.token_endpoint_auth_method).toBe('none');
  });

  test('a redirect address that could run code or leak a code is refused at registration', async () => {
    for (const bad of ['javascript:alert(1)', 'http://evil.example/cb', 'https://tool.example/cb#frag', 'data:text/html,x', 'not a url']) {
      const reply = await send(setup.live, '/register', { method: 'POST', body: JSON.stringify({ redirect_uris: [bad] }) });
      expect(reply.status).toBe(400);
    }
    expect((await send(setup.live, '/register', { method: 'POST', body: '{}' })).status).toBe(400);
    expect((await send(setup.live, '/register', { method: 'POST', body: 'nope' })).status).toBe(400);
  });

  test('authorize says plainly, and sends nothing anywhere, for an unknown tool or a redirect that was not registered', async () => {
    const clientId = await registerClient(setup.live);
    const { challenge } = verifierFor();
    const base = { response_type: 'code', code_challenge: challenge, code_challenge_method: 'S256' };
    const unknown = await send(setup.live, `/authorize?${new URLSearchParams({ ...base, client_id: 'nobody', redirect_uri: REDIRECT })}`);
    expect(unknown.status).toBe(400);
    expect(unknown.headers['location']).toBeUndefined();
    const other = await send(setup.live, `/authorize?${new URLSearchParams({ ...base, client_id: clientId, redirect_uri: `${REDIRECT}/../x` })}`);
    expect(other.status).toBe(400);
    expect(other.headers['location']).toBeUndefined();
    const prefix = await send(setup.live, `/authorize?${new URLSearchParams({ ...base, client_id: clientId, redirect_uri: `${REDIRECT}x` })}`);
    expect(prefix.status).toBe(400);
  });

  test('authorize without PKCE S256 is sent back to the tool as an error, not on to GitHub', async () => {
    const clientId = await registerClient(setup.live);
    for (const extra of [{}, { code_challenge_method: 'plain', code_challenge: 'x'.repeat(43) }]) {
      const query = new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: REDIRECT, state: 's1', ...extra });
      const reply = await send(setup.live, `/authorize?${query}`);
      expect(reply.status).toBe(302);
      const to = new URL(String(reply.headers['location']));
      expect(to.origin + to.pathname).toBe(REDIRECT);
      expect(to.searchParams.get('error')).toBe('invalid_request');
      expect(to.searchParams.get('state')).toBe('s1');
    }
  });
});

describe('sign-in: the whole flow', () => {
  let setup: Setup;
  beforeAll(async () => {
    setup = await start({ writers: ['Alice'], writeKey: KEY });
  });

  test('authorize, GitHub, token, then an MCP request is offered register and a change is accepted and attributed', async () => {
    expect(await toolNames(setup.live)).toEqual(['find', 'get', 'register']);
    const { tokens } = await getTokens(setup, 'alice');
    expect(tokens.token_type).toBe('Bearer');
    expect(tokens.expires_in).toBe(3600);
    expect(tokens.refresh_token.length).toBeGreaterThan(20);
    expect(await toolNames(setup.live, tokens.access_token)).toEqual(['find', 'get', 'register']);
    const before = setup.events.length;
    const { message } = await rpc(setup.live, 'tools/call', { name: 'register', arguments: GOOD }, tokens.access_token);
    expect(textOf(message).startsWith('Accepted')).toBe(true);
    // Who made it: in the registry's event and in the service's log line.
    expect(setup.events.length).toBe(before + 1);
    expect(setup.events.at(-1)?.who).toBe('alice');
    expect(setup.logs.some(line => line.startsWith('mcp: alice registered version'))).toBe(true);
  });

  test('the shared write key still works, and is recorded as the write key', async () => {
    expect(await toolNames(setup.live, KEY)).toEqual(['find', 'get', 'register']);
    const before = setup.events.length;
    const { message } = await rpc(setup.live, 'tools/call', { name: 'register', arguments: { edits: [{ card: 'home-page', at: '0', append: { heading: { rank: 3, text: '#signup.name' } } }] } }, KEY);
    expect(textOf(message).startsWith('Accepted')).toBe(true);
    expect(setup.events.length).toBe(before + 1);
    expect(setup.events.at(-1)?.who).toBe('write-key');
  });

  test('a wrong PKCE verifier is refused', async () => {
    const clientId = await registerClient(setup.live);
    const { challenge } = verifierFor();
    const back = await signIn(setup, clientId, challenge, 'alice');
    const reply = await tokenRequest(setup.live, { grant_type: 'authorization_code', code: back.searchParams.get('code') ?? '', redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifierFor().verifier });
    expect(reply.status).toBe(400);
    expect(JSON.parse(reply.body).error).toBe('invalid_grant');
    // The code was spent by the failed try.
    const { verifier } = verifierFor();
    const again = await tokenRequest(setup.live, { grant_type: 'authorization_code', code: back.searchParams.get('code') ?? '', redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier });
    expect(again.status).toBe(400);
  });

  test('a code works once', async () => {
    const clientId = await registerClient(setup.live);
    const { verifier, challenge } = verifierFor();
    const back = await signIn(setup, clientId, challenge, 'alice');
    const fields = { grant_type: 'authorization_code', code: back.searchParams.get('code') ?? '', redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier };
    expect((await tokenRequest(setup.live, fields)).status).toBe(200);
    const second = await tokenRequest(setup.live, fields);
    expect(second.status).toBe(400);
    expect(JSON.parse(second.body).error).toBe('invalid_grant');
  });

  test('a code is bound to its tool and its redirect address', async () => {
    const clientId = await registerClient(setup.live);
    const other = await registerClient(setup.live, 'http://localhost:9999/cb');
    const { verifier, challenge } = verifierFor();
    const back = await signIn(setup, clientId, challenge, 'alice');
    const code = back.searchParams.get('code') ?? '';
    expect((await tokenRequest(setup.live, { grant_type: 'authorization_code', code, redirect_uri: REDIRECT, client_id: other, code_verifier: verifier })).status).toBe(400);
    const back2 = await signIn(setup, clientId, challenge, 'alice');
    expect((await tokenRequest(setup.live, { grant_type: 'authorization_code', code: back2.searchParams.get('code') ?? '', redirect_uri: 'http://localhost:9999/cb', client_id: clientId, code_verifier: verifier })).status).toBe(400);
  });

  test('the GitHub state works once and an unknown state is refused', async () => {
    const clientId = await registerClient(setup.live);
    const { challenge } = verifierFor();
    const { fields, cookie } = await consentFor(setup, clientId, challenge);
    const authorize = await decide(setup.live, { ...fields, decision: 'approve' }, cookie);
    const state = new URL(String(authorize.headers['location'])).searchParams.get('state') ?? '';
    // The consent page's own key is no GitHub state.
    expect((await send(setup.live, `/oauth/github/callback?code=${setup.github.approve('alice')}&state=${fields.request}`)).status).toBe(400);
    expect((await send(setup.live, `/oauth/github/callback?code=${setup.github.approve('alice')}&state=${state}`)).status).toBe(302);
    expect((await send(setup.live, `/oauth/github/callback?code=${setup.github.approve('alice')}&state=${state}`)).status).toBe(400);
    expect((await send(setup.live, `/oauth/github/callback?code=${setup.github.approve('alice')}&state=made-up`)).status).toBe(400);
    expect((await send(setup.live, `/oauth/github/callback?code=${setup.github.approve('alice')}`)).status).toBe(400);
  });

  test('a login that is not on the list is refused, and gets no code', async () => {
    const clientId = await registerClient(setup.live);
    const { challenge } = verifierFor();
    const back = await signIn(setup, clientId, challenge, 'mallory');
    expect(back.searchParams.get('error')).toBe('access_denied');
    expect(back.searchParams.get('code')).toBeNull();
    expect(back.searchParams.get('state')).toBe('tool-state');
  });

  test('the list ignores letter case', async () => {
    const { tokens } = await getTokens(setup, 'ALICE');
    expect(await toolNames(setup.live, tokens.access_token)).toContain('register');
  });

  test('a refresh token gives a new pair once, and the old pair stops', async () => {
    const { tokens, clientId } = await getTokens(setup, 'alice');
    const fields = { grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: clientId };
    const reply = await tokenRequest(setup.live, fields);
    expect(reply.status).toBe(200);
    const next = JSON.parse(reply.body) as Tokens;
    expect(next.access_token).not.toBe(tokens.access_token);
    expect(await toolNames(setup.live, next.access_token)).toContain('register');
    expect((await tokenRequest(setup.live, fields)).status).toBe(400);
    // A refresh token is no access token.
    expect((await rpc(setup.live, 'tools/list', {}, next.refresh_token)).reply.status).toBe(401);
    // Another tool's id does not unlock this one's refresh token.
    const other = await registerClient(setup.live, 'http://localhost:9999/cb');
    expect((await tokenRequest(setup.live, { grant_type: 'refresh_token', refresh_token: next.refresh_token, client_id: other })).status).toBe(400);
  });

  test('a bearer that is no key and no token is 401 with the sign-in pointer', async () => {
    const { reply } = await rpc(setup.live, 'tools/list', {}, 'made-up-token');
    expect(reply.status).toBe(401);
    expect(String(reply.headers['www-authenticate'])).toContain(`resource_metadata="${BASE}/.well-known/oauth-protected-resource/mcp"`);
    expect(String(reply.headers['www-authenticate'])).toContain('invalid_token');
  });
});

describe('sign-in: reading and writing without a token', () => {
  let setup: Setup;
  beforeAll(async () => {
    setup = await start();
  });

  test('connecting and reading with no sign-in is not a 401', async () => {
    const init = await rpc(setup.live, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
    expect(init.reply.status).toBe(200);
    expect(await toolNames(setup.live)).toEqual(['find', 'get', 'register']);
    const found = await rpc(setup.live, 'tools/call', { name: 'find', arguments: { query: 'heading' } });
    expect(found.reply.status).toBe(200);
    expect(found.message?.result?.['isError']).toBeUndefined();
    const got = await rpc(setup.live, 'tools/call', { name: 'get', arguments: { names: ['home-page'] } });
    expect(got.reply.status).toBe(200);
    expect(textOf(got.message)).toContain('home-page');
  });

  test('trying to register with no sign-in is 401 with WWW-Authenticate pointing at the resource metadata, and writes nothing', async () => {
    const before = setup.registry.version;
    const { reply } = await rpc(setup.live, 'tools/call', { name: 'register', arguments: GOOD });
    expect(reply.status).toBe(401);
    expect(String(reply.headers['www-authenticate'])).toBe(`Bearer resource_metadata="${BASE}/.well-known/oauth-protected-resource/mcp"`);
    // The same inside a batch.
    const batch = await send(setup.live, '/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify([{ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'register', arguments: GOOD } }]) });
    expect(batch.status).toBe(401);
    expect(setup.registry.version).toBe(before);
  });

  test('registering a variant set with no sign-in is 401 and writes nothing, as for any card', async () => {
    const before = setup.registry.version;
    const set = { name: 'probe-badge-variants', kind: 'variants', block: 'badge', purpose: 'Probe.', variants: { quiet: { settings: { wash: 'muted' } } } };
    const { reply } = await rpc(setup.live, 'tools/call', { name: 'register', arguments: { cards: [set] } });
    expect(reply.status).toBe(401);
    expect(setup.registry.version).toBe(before);
    expect(setup.registry.definition.variants?.['probe-badge-variants']).toBeUndefined();
    const wrong = await rpc(setup.live, 'tools/call', { name: 'register', arguments: { cards: [set] } }, 'not-a-token');
    expect(wrong.reply.status).toBe(401);
    expect(setup.registry.definition.variants?.['probe-badge-variants']).toBeUndefined();
  });

  test('with sign-in set up but no key, a client can still be sent the metadata the 401 points at', async () => {
    const reply = await send(setup.live, '/.well-known/oauth-protected-resource/mcp');
    expect(reply.status).toBe(200);
  });
});

describe('sign-in: revoking, expiry and restarts', () => {
  test('taking a login off the list stops its existing tokens at once', async () => {
    const setup = await start({ writers: ['alice', 'bob'] });
    const { tokens, clientId } = await getTokens(setup, 'alice');
    expect(await toolNames(setup.live, tokens.access_token)).toContain('register');
    setup.writers.splice(0, setup.writers.length, 'bob');
    const { reply } = await rpc(setup.live, 'tools/call', { name: 'register', arguments: GOOD }, tokens.access_token);
    expect(reply.status).toBe(401);
    // The refresh token cannot bring it back either.
    expect((await tokenRequest(setup.live, { grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: clientId })).status).toBe(400);
    // Put back, the same access token works again: the list is the only authority.
    setup.writers.push('alice');
    expect(await toolNames(setup.live, tokens.access_token)).toContain('register');
  });

  test('only hashes are stored, with login and expiry, and tokens outlive a restart through the store', async () => {
    const first = await start({ writers: ['alice'] });
    const { tokens } = await getTokens(first, 'alice');
    const kept = [...first.store.tokens.values()];
    expect(kept.length).toBe(2);
    for (const record of kept) {
      expect(record.login).toBe('alice');
      expect(record.expiresAt).toBeGreaterThan(Date.now());
      expect(record.hash).toBe(createHash('sha256').update(record.kind === 'access' ? tokens.access_token : tokens.refresh_token).digest('hex'));
    }
    expect(JSON.stringify(kept)).not.toContain(tokens.access_token);
    expect(JSON.stringify(kept)).not.toContain(tokens.refresh_token);
    // A second service over the same store, as after the host slept.
    const second = await start({ writers: ['alice'], store: first.store });
    expect(await toolNames(second.live, tokens.access_token)).toContain('register');
  });

  test('an expired access token is 401', async () => {
    const setup = await start({ writers: ['alice'] });
    const { tokens } = await getTokens(setup, 'alice');
    for (const [hash, record] of setup.store.tokens) setup.store.tokens.set(hash, { ...record, expiresAt: Date.now() - 1 });
    const second = await start({ writers: ['alice'], store: setup.store });
    // Expired records are not even loaded.
    expect((await rpc(second.live, 'tools/list', {}, tokens.access_token)).reply.status).toBe(401);
  });
});

describe('sign-in: set-up and secrets', () => {
  test('with neither GitHub nor a key it is read-only as before, and the sign-in routes are not there', async () => {
    const setup = await start({ noGithub: true });
    expect(await toolNames(setup.live)).toEqual(['find', 'get']);
    expect((await send(setup.live, '/register', { method: 'POST', body: '{}' })).status).toBe(405);
    expect((await send(setup.live, '/.well-known/oauth-authorization-server')).status).toBe(404);
    const { reply, message } = await rpc(setup.live, 'tools/call', { name: 'register', arguments: GOOD });
    expect(reply.status < 400 ? message?.result?.['isError'] === true || message?.error !== undefined : true).toBe(true);
    expect(setup.registry.version).toBe(1);
  });

  test('the auth endpoints are lightly rate limited', async () => {
    const setup = await start();
    let limited = false;
    for (let count = 0; count < 60 && !limited; count += 1) limited = (await send(setup.live, '/authorize?client_id=x', { ip: '203.0.113.9' })).status === 429;
    expect(limited).toBe(true);
  });

  test('no secret, token, code or key appears in any log line', async () => {
    const setup = await start({ writers: ['alice'], writeKey: KEY });
    const { tokens, clientId } = await getTokens(setup, 'alice');
    await rpc(setup.live, 'tools/call', { name: 'register', arguments: GOOD }, tokens.access_token);
    await rpc(setup.live, 'tools/call', { name: 'register', arguments: GOOD }, 'a-wrong-bearer-value');
    await tokenRequest(setup.live, { grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: clientId });
    await send(setup.live, '/oauth/github/callback?code=secretcode&state=nope');
    const everything = setup.logs.join('\n');
    for (const secret of [GITHUB_SECRET, KEY, tokens.access_token, tokens.refresh_token, 'gho_alice', 'a-wrong-bearer-value']) expect(everything).not.toContain(secret);
    expect(setup.logs.length).toBeGreaterThan(0);
  });
});

describe('sign-in: the consent page', () => {
  let setup: Setup;
  beforeAll(async () => {
    setup = await start({ writers: ['alice'] });
  });

  test('authorize shows a page naming the tool and where the sign-in goes, and cannot be framed', async () => {
    const clientId = await registerClient(setup.live);
    const { page } = await consentFor(setup, clientId, verifierFor().challenge);
    expect(page.status).toBe(200);
    expect(page.headers['content-type']).toContain('text/html');
    expect(page.headers['x-frame-options']).toBe('DENY');
    expect(String(page.headers['content-security-policy'])).toContain("frame-ancestors 'none'");
    expect(page.body).toContain('Test tool');
    expect(page.body).toContain(REDIRECT);
    expect(page.body).not.toContain('WARNING');
    expect(page.body).not.toMatch(/<script|src=|href=/);
    expect(String(page.headers['set-cookie'])).toMatch(/HttpOnly.*SameSite=Strict/);
  });

  test('a redirect that is not on this computer gets the stronger warning, and every value is escaped', async () => {
    const odd = 'https://tool.example/cb?x=<script>alert(1)</script>&y="z"';
    const clientId = await registerClient(setup.live, odd);
    const { page } = await consentFor(setup, clientId, verifierFor().challenge, {}, odd);
    expect(page.status).toBe(200);
    expect(page.body).toContain('WARNING');
    expect(page.body).not.toContain('<script>');
    expect(page.body).toContain('&#60;script&#62;');
    expect(page.body).not.toContain('y="z"');
  });

  test('cancel goes back to the tool as access_denied and never reaches GitHub', async () => {
    const clientId = await registerClient(setup.live);
    const { fields, cookie } = await consentFor(setup, clientId, verifierFor().challenge);
    const reply = await decide(setup.live, { ...fields, decision: 'cancel' }, cookie);
    expect(reply.status).toBe(302);
    const to = new URL(String(reply.headers['location']));
    expect(to.origin + to.pathname).toBe(REDIRECT);
    expect(to.searchParams.get('error')).toBe('access_denied');
    expect(to.searchParams.get('state')).toBe('tool-state');
  });

  test('an approval needs the cookie the page set, and the token it carried', async () => {
    const clientId = await registerClient(setup.live);
    const { challenge } = verifierFor();
    // No cookie: a form posted from another site.
    const one = await consentFor(setup, clientId, challenge);
    expect((await decide(setup.live, { ...one.fields, decision: 'approve' }, '')).status).toBe(400);
    // The attacker's own page and token, sent from the victim's browser with the victim's cookie.
    const victim = await consentFor(setup, clientId, challenge);
    const attacker = await consentFor(setup, clientId, challenge);
    expect((await decide(setup.live, { ...attacker.fields, decision: 'approve' }, victim.cookie)).status).toBe(400);
    // A made-up token.
    const two = await consentFor(setup, clientId, challenge);
    expect((await decide(setup.live, { request: two.fields.request, csrf: 'made-up', decision: 'approve' }, 'ir_consent=made-up')).status).toBe(400);
    // And a page answers once.
    const three = await consentFor(setup, clientId, challenge);
    expect((await decide(setup.live, { ...three.fields, decision: 'approve' }, three.cookie)).status).toBe(302);
    expect((await decide(setup.live, { ...three.fields, decision: 'approve' }, three.cookie)).status).toBe(400);
  });
});

describe('sign-in: limits, expiry and who', () => {
  test('the rate limit counts the last X-Forwarded-For entry, not the first', async () => {
    const setup = await start();
    let limited = false;
    for (let count = 0; count < 60 && !limited; count += 1) limited = (await send(setup.live, '/authorize?client_id=x', { headers: { 'x-forwarded-for': `${count}.1.1.1, 203.0.113.50` } })).status === 429;
    expect(limited).toBe(true);
    // Another caller is not held back.
    expect((await send(setup.live, '/authorize?client_id=x', { headers: { 'x-forwarded-for': '9.9.9.9, 203.0.113.51' } })).status).toBe(400);
  });

  test('the rate window holds a bounded number of callers', () => {
    const window = new RateWindow(2, 1000, 3);
    for (const who of ['a', 'b', 'c', 'd', 'e']) window.over(who, 1);
    expect(window.size).toBe(3);
    expect(window.over('e', 2)).toBe(false);
    expect(window.over('e', 3)).toBe(true);
    const request = { headers: { 'x-forwarded-for': 'evil, 198.51.100.7' }, socket: { remoteAddress: '10.0.0.1' } } as unknown as IncomingMessage;
    expect(clientAddress(request, true)).toBe('198.51.100.7');
    expect(clientAddress(request, false)).toBe('10.0.0.1');
  });

  test('a tool that never signed anyone in is forgotten after a day; one that did is kept', async () => {
    let clock = Date.now();
    const setup = await start({ writers: ['alice'], now: () => clock });
    const idle = await registerClient(setup.live);
    const { clientId: used } = await getTokens(setup, 'alice');
    const stored = [...setup.store.clients.values()];
    expect(stored.find(client => client.clientId === idle)?.expiresAt).toBeGreaterThan(clock);
    expect(stored.find(client => client.clientId === used)?.expiresAt).toBeUndefined();
    clock += 25 * 60 * 60_000;
    const challenge = verifierFor().challenge;
    expect((await consentFor(setup, idle, challenge)).page.status).toBe(400);
    expect((await consentFor(setup, used, challenge)).page.status).toBe(200);
    expect(setup.store.clients.has(idle)).toBe(false);
  });

  test('one tool may have only a few sign-ins waiting', async () => {
    const setup = await start();
    const clientId = await registerClient(setup.live);
    const { challenge } = verifierFor();
    let refused = 0;
    for (let count = 0; count < 25; count += 1) {
      const { page } = await consentFor(setup, clientId, challenge);
      if (page.status === 302) refused += 1;
    }
    expect(refused).toBe(5);
    // Another tool is not held back.
    const other = await registerClient(setup.live, 'http://localhost:9999/cb');
    expect((await consentFor(setup, other, challenge, {}, 'http://localhost:9999/cb')).page.status).toBe(200);
  });

  test('a login stays tied to the GitHub account it was first seen with', async () => {
    const setup = await start({ writers: ['alice'] });
    const first = await getTokens(setup, 'alice');
    expect(setup.store.bindings.get('alice')?.githubId).toBe(1005);
    const clientId = await registerClient(setup.live);
    const back = await signIn(setup, clientId, verifierFor().challenge, 'alice', {}, 777);
    expect(back.searchParams.get('error')).toBe('access_denied');
    expect(back.searchParams.get('code')).toBeNull();
    expect(setup.logs.some(line => line.includes('first seen with account 1005'))).toBe(true);
    // The first account is not disturbed.
    expect(await toolNames(setup.live, first.tokens.access_token)).toContain('register');
  });

  test('an entry login:id on the list needs that account number', async () => {
    const setup = await start({ writers: ['bob:42'] });
    const clientId = await registerClient(setup.live);
    expect((await signIn(setup, clientId, verifierFor().challenge, 'bob', {}, 43)).searchParams.get('error')).toBe('access_denied');
    expect((await signIn(setup, clientId, verifierFor().challenge, 'Bob', {}, 42)).searchParams.get('code')).not.toBeNull();
  });

  test('a refresh token shown again after it was swapped ends the whole sign-in, and the log has no token', async () => {
    const setup = await start({ writers: ['alice'] });
    const { tokens, clientId } = await getTokens(setup, 'alice');
    const fields = { grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: clientId };
    const next = JSON.parse((await tokenRequest(setup.live, fields)).body) as Tokens;
    expect(await toolNames(setup.live, next.access_token)).toContain('register');
    expect((await tokenRequest(setup.live, fields)).status).toBe(400);
    expect((await rpc(setup.live, 'tools/list', {}, next.access_token)).reply.status).toBe(401);
    expect((await tokenRequest(setup.live, { ...fields, refresh_token: next.refresh_token })).status).toBe(400);
    expect(setup.logs.some(line => line.includes('already used was shown again for alice'))).toBe(true);
    for (const secret of [tokens.refresh_token, next.refresh_token, next.access_token]) expect(setup.logs.join('\n')).not.toContain(secret);
  });

  test('handing in content with a sign-in is logged with who', async () => {
    const setup = await start({ writers: ['alice'], writeKey: KEY });
    const { tokens } = await getTokens(setup, 'alice');
    const put = (bearer: string): Promise<Reply> => send(setup.live, '/content/home-page', { method: 'PUT', headers: { authorization: `Bearer ${bearer}` }, body: JSON.stringify({ title: 'T', intro: 'I' }) });
    expect((await put(tokens.access_token)).status).toBe(200);
    expect((await put(KEY)).status).toBe(200);
    expect((await put('nope')).status).toBe(401);
    expect(setup.logs).toContain('content: alice handed in content for home-page');
    expect(setup.logs).toContain('content: write-key handed in content for home-page');
  });

  test('register is listed to someone who has not signed in, and find and get still work for them', async () => {
    const setup = await start({ writers: ['alice'] });
    expect(await toolNames(setup.live)).toEqual(['find', 'get', 'register']);
    expect((await rpc(setup.live, 'tools/call', { name: 'find', arguments: { query: 'heading' } })).reply.status).toBe(200);
    expect((await rpc(setup.live, 'tools/call', { name: 'register', arguments: GOOD })).reply.status).toBe(401);
  });
});
