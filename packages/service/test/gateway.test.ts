/**
 * The registry's own gateway (record 0060, decision 1): site tokens only, only calls the definition names, only to the API's
 * own address, read-only, rate-limited, and a token works only for the project that set it and is never shown back.
 * Two gateways stand for two projects; the API and its token are stand-ins.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createServer, request as httpRequest } from 'node:http';
import type { Server } from 'node:http';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Definition } from '@inregister/definition';
import { CALLS_A_MINUTE, createRegistryGateway } from '../src/gateway.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const TOKEN_A = 'stand-in-token-of-project-a';
const sample = loadDefinition(join(ROOT, 'definition'));

/** The sample with a content service whose token the registry's gateway holds. */
function withCms(): Definition {
  return {
    ...sample,
    contract: {
      ...sample.contract,
      apis: {
        cms: { purpose: 'Content.', base: { $setting: 'cms.url' }, session: { source: 'site-token', token: { $secret: 'cms.token' } } },
        account: { purpose: 'Accounts.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } },
      },
      calls: {
        ...sample.contract.calls,
        'cms.entry': { purpose: 'One entry.', backend: { method: 'GET', path: '/entries/{slug}', api: 'cms' }, takes: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] }, returns: { type: 'object' } },
        'cms.write': { purpose: 'Writes.', backend: { method: 'POST', path: '/entries', api: 'cms' }, returns: { type: 'object' } },
        'account.me': { purpose: 'Me.', backend: { method: 'GET', path: '/me', api: 'account' }, returns: { type: 'object' } },
      },
    },
  };
}

const sent: { project: string; url: string; auth: string | undefined }[] = [];
const servers: Server[] = [];
let port = 0;

beforeAll(async () => {
  const definition = withCms();
  const gateways = Object.fromEntries(
    ['a', 'b'].map(project => [
      project,
      createRegistryGateway({
        definition: () => definition,
        fetch: async (url, init) => {
          sent.push({ project, url, auth: (init.headers as Record<string, string>)['authorization'] });
          return Response.json({ title: 'About' }, { headers: { 'set-cookie': 'upstream=1' } });
        },
      }),
    ]),
  );
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const [, project = '', , ...rest] = url.pathname.split('/');
    const gateway = gateways[project];
    if (gateway === undefined) return void response.writeHead(404).end();
    void gateway.handle(request, response, rest.map(decodeURIComponent), request.headers.authorization === 'Bearer writer');
  });
  servers.push(server);
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  port = (server.address() as { port: number }).port;
});

afterAll(() => {
  for (const server of servers) server.close();
});

interface Reply {
  readonly status: number;
  readonly headers: Record<string, string | string[] | undefined>;
  readonly body: string;
}

function send(path: string, options: { method?: string; body?: string; headers?: Record<string, string>; from?: string } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: '127.0.0.1', port, path, method: options.method ?? 'GET', headers: { ...(options.body === undefined ? {} : { 'content-type': 'application/json' }), ...options.headers } }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

const call = (project: string, name: string, input: unknown = {}, headers: Record<string, string> = {}): Promise<Reply> => send(`/${project}/gateway/call/${name}`, { method: 'POST', body: JSON.stringify({ input }), headers });
const setTokens = (project: string, body: unknown, writer = true): Promise<Reply> => send(`/${project}/gateway/tokens`, { method: 'PUT', body: JSON.stringify(body), headers: writer ? { authorization: 'Bearer writer' } : {} });

describe("the registry's gateway", () => {
  test('only a writer sets a token, and only names a site-token API uses', async () => {
    expect((await setTokens('a', { secrets: { 'cms.token': TOKEN_A } }, false)).status).toBe(401);
    expect((await setTokens('a', { secrets: { 'other.token': 'x' } })).status).toBe(400);
    expect((await setTokens('a', { settings: { 'cms.url': 'http://cms.example' } })).status).toBe(400);
    const set = await setTokens('a', { secrets: { 'cms.token': TOKEN_A }, settings: { 'cms.url': 'https://cms.example' } });
    expect(set.status).toBe(200);
    expect(set.body).not.toContain(TOKEN_A);
  });

  test('a token is never shown back: the list gives names only', async () => {
    const listed = await send('/a/gateway/tokens', { headers: { authorization: 'Bearer writer' } });
    expect(JSON.parse(listed.body)).toEqual({ secrets: ['cms.token'], settings: ['cms.url'] });
    expect(listed.body).not.toContain(TOKEN_A);
    expect((await send('/a/gateway/tokens')).status).toBe(401);
  });

  test('a named read goes to the API with the token, from any site, and the answer holds no token or upstream cookie', async () => {
    const answer = await call('a', 'cms.entry', { slug: 'about' }, { origin: 'https://any-site.example' });
    expect(answer.status).toBe(200);
    expect(JSON.parse(answer.body)).toEqual({ title: 'About' });
    expect(answer.headers['access-control-allow-origin']).toBe('*');
    expect(answer.headers['set-cookie']).toBeUndefined();
    expect(JSON.stringify(answer)).not.toContain(TOKEN_A);
    expect(sent.at(-1)).toEqual({ project: 'a', url: 'https://cms.example/entries/about', auth: `Bearer ${TOKEN_A}` });
  });

  test('a token works only for the project that set it', async () => {
    const before = sent.length;
    const other = await call('b', 'cms.entry', { slug: 'about' });
    expect(other.status).toBe(500);
    expect(other.body).not.toContain(TOKEN_A);
    expect(sent.length).toBe(before);
  });

  test('a write, a visitor call and a name the definition does not have are refused, and nothing is sent', async () => {
    const before = sent.length;
    expect((await call('a', 'cms.write')).status).toBe(403);
    expect((await call('a', 'account.me')).status).toBe(403);
    expect((await call('a', 'cms.secrets')).status).toBe(404);
    expect((await call('a', 'plans.list')).status).toBe(404);
    expect(sent.length).toBe(before);
  });

  test('an input cannot leave the API\'s own address', async () => {
    for (const slug of ['../../admin', '//evil.example', '@evil.example']) expect((await call('a', 'cms.entry', { slug })).status).toBe(200);
    for (const one of sent.filter(item => item.project === 'a')) expect(new URL(one.url).origin).toBe('https://cms.example');
  });

  test(`one caller gets at most ${CALLS_A_MINUTE} calls a minute`, async () => {
    const statuses: number[] = [];
    for (let index = 0; index < CALLS_A_MINUTE + 5; index += 1) statuses.push((await call('a', 'cms.entry', { slug: 'x' })).status);
    expect(statuses).toContain(429);
    expect(statuses.filter(status => status === 200).length).toBeLessThanOrEqual(CALLS_A_MINUTE);
  });

  test('taking the tokens away leaves none', async () => {
    expect((await send('/a/gateway/tokens', { method: 'DELETE', headers: { authorization: 'Bearer writer' } })).status).toBe(200);
    expect(JSON.parse((await send('/a/gateway/tokens', { headers: { authorization: 'Bearer writer' } })).body)).toEqual({ secrets: [], settings: [] });
  });
});
