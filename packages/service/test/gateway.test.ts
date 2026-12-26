/**
 * The registry's own gateway (record 0060, decision 1): site tokens only, only calls the definition names, only to the API's
 * own public address, read-only, rate-limited, and a token works only for the project that set it and is never shown back.
 * Two gateways stand for two projects; DNS, the API and its token are stand-ins.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { createServer, request as httpRequest } from 'node:http';
import type { Server } from 'node:http';
import type { LookupAddress } from 'node:dns';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Api, Call, Definition } from '@inregister/definition';
import { CALLS_A_MINUTE, UNBOUND_API_FIELDS, UNBOUND_CALL_FIELDS, createRegistryGateway } from '../src/gateway.ts';
import { createGateway } from '@inregister/gateway';
import { isBlockedAddress, pinnedFetch, pinnedHeaders } from '../src/public-address.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const TOKEN_A = 'stand-in-token-of-project-a';
const sample = loadDefinition(join(ROOT, 'definition'));

/** The sample with a content service whose token the registry's gateway holds. `base` is the setting its address is in. */
function withCms(base = 'cms.url'): Definition {
  return {
    ...sample,
    contract: {
      ...sample.contract,
      apis: {
        cms: { purpose: 'Content.', base: { $setting: base }, session: { source: 'site-token', token: { $secret: 'cms.token' } } },
        account: { purpose: 'Accounts.', base: { $setting: 'account.url' }, session: { source: 'visitor-session' } },
      },
      calls: {
        ...sample.contract.calls,
        'cms.entry': { purpose: 'One entry.', backend: { method: 'GET', path: '/entries/{slug}', api: 'cms' }, takes: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] }, returns: { type: 'object' } },
        'cms.write': { purpose: 'Writes.', backend: { method: 'POST', path: '/entries', api: 'cms' }, returns: { type: 'object' } },
        'cms.named': { purpose: 'Names only its API, so only a site\'s connector can send it.', backend: { api: 'cms', reads: true }, returns: { type: 'object' } },
        'account.me': { purpose: 'Me.', backend: { method: 'GET', path: '/me', api: 'account' }, returns: { type: 'object' } },
      },
    },
  };
}

/** Stand-in DNS: what each name answers now. A test changes it to play a name that answers differently later. */
const dns = new Map<string, string[]>();
const resolve = async (host: string): Promise<LookupAddress[]> => {
  if (/^[\d.]+$/.test(host) || host.includes(':')) return [{ address: host.replace(/^\[|\]$/g, ''), family: host.includes(':') ? 6 : 4 }];
  const found = dns.get(host);
  if (found === undefined) throw new Error('ENOTFOUND');
  return found.map(address => ({ address, family: address.includes(':') ? 6 : 4 }));
};

const sent: { project: string; url: string; address: string; auth: string | undefined }[] = [];
/** What the stand-in API answers next. */
let reply = (): Response => Response.json({ title: 'About' }, { headers: { 'set-cookie': 'upstream=1' } });
const definitions: Record<string, Definition> = {};
const logged: string[] = [];
const servers: Server[] = [];
let port = 0;

beforeAll(async () => {
  const gateways = Object.fromEntries(
    ['a', 'b'].map(project => {
      definitions[project] = withCms();
      return [
        project,
        createRegistryGateway({
          definition: () => definitions[project] as Definition,
          behindProxy: true,
          log: line => logged.push(line),
          resolve,
          connect: async (url, address, init) => {
            sent.push({ project, url: url.href, address: address.address, auth: new Headers(init.headers).get('authorization') ?? undefined });
            return reply();
          },
        }),
      ];
    }),
  );
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const [, project = '', , ...rest] = url.pathname.split('/');
    const gateway = gateways[project];
    if (gateway === undefined) return void response.writeHead(404).end();
    const auth = request.headers.authorization;
    void gateway.handle(request, response, rest.map(decodeURIComponent), { writer: auth === 'Bearer writer' || auth === 'Bearer owner', owner: auth === 'Bearer owner' });
  });
  servers.push(server);
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  port = (server.address() as { port: number }).port;
});

beforeEach(() => {
  dns.clear();
  dns.set('cms.example', ['93.184.216.34']);
  dns.set('cms-two.example', ['93.184.216.35']);
  reply = () => Response.json({ title: 'About' }, { headers: { 'set-cookie': 'upstream=1' } });
});

afterAll(() => {
  for (const server of servers) server.close();
});

interface Reply {
  readonly status: number;
  readonly headers: Record<string, string | string[] | undefined>;
  readonly body: string;
}

/** An answer without its date, to compare two answers byte for byte. */
const without = (reply: { status: number; headers: Record<string, unknown>; body: string }): unknown => ({ status: reply.status, body: reply.body, headers: Object.fromEntries(Object.entries(reply.headers).filter(([name]) => name !== 'date')) });

let caller = 0;
function send(path: string, options: { method?: string; body?: string; headers?: Record<string, string> } = {}): Promise<Reply> {
  return new Promise((done, reject) => {
    const req = httpRequest({ host: '127.0.0.1', port, path, method: options.method ?? 'GET', headers: { ...(options.body === undefined ? {} : { 'content-type': 'application/json' }), ...options.headers } }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => done({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

let address = 0;
/** Each call comes from its own address unless the test names one, so the rate test does not spend the others' calls. */
const call = (project: string, name: string, input: unknown = {}, headers: Record<string, string> = {}): Promise<Reply> => {
  address += 1;
  return send(`/${project}/gateway/call/${name}`, { method: 'POST', body: JSON.stringify({ input }), headers: { 'x-forwarded-for': `10.${(address >> 8) & 255}.${address & 255}.1`, ...headers } });
};
const setTokens = (project: string, body: unknown, as: 'writer' | 'owner' | 'nobody' = 'owner'): Promise<Reply> =>
  send(`/${project}/gateway/tokens`, { method: 'PUT', body: JSON.stringify(body), headers: as === 'nobody' ? {} : { authorization: `Bearer ${as}` } });
const listed = async (project: string): Promise<unknown> => JSON.parse((await send(`/${project}/gateway/tokens`, { headers: { authorization: 'Bearer writer' } })).body);
/** Sets project a up as a site would: its owner gives the address, then any writer the token. */
async function setUp(): Promise<void> {
  await send('/a/gateway/tokens', { method: 'DELETE', headers: { authorization: 'Bearer owner' } });
  definitions['a'] = withCms();
  expect((await setTokens('a', { settings: { 'cms.url': 'https://cms.example' } }, 'owner')).status).toBe(200);
  expect((await setTokens('a', { secrets: { 'cms.token': TOKEN_A } }, 'writer')).status).toBe(200);
}

describe("the registry's gateway", () => {
  test('only a writer sets a token, and only names a site-token API uses', async () => {
    expect((await setTokens('a', { secrets: { 'cms.token': TOKEN_A } }, 'nobody')).status).toBe(401);
    expect((await setTokens('a', { secrets: { 'other.token': 'x' } })).status).toBe(400);
    expect((await setTokens('a', { settings: { 'cms.url': 'http://cms.example' } })).status).toBe(400);
    const set = await setTokens('a', { secrets: { 'cms.token': TOKEN_A }, settings: { 'cms.url': 'https://cms.example' } });
    expect(set.status).toBe(200);
    expect(set.body).not.toContain(TOKEN_A);
  });

  test('a token is never shown back: the list gives names only', async () => {
    await setUp();
    const shown = await send('/a/gateway/tokens', { headers: { authorization: 'Bearer writer' } });
    expect(JSON.parse(shown.body)).toEqual({ secrets: ['cms.token'], settings: ['cms.url'] });
    expect(shown.body).not.toContain(TOKEN_A);
    expect((await send('/a/gateway/tokens')).status).toBe(401);
  });

  test('a named read goes to the API with the token, from any site, and the answer holds no token or upstream cookie', async () => {
    await setUp();
    const answer = await call('a', 'cms.entry', { slug: 'about' }, { origin: 'https://any-site.example' });
    expect(answer.status).toBe(200);
    expect(JSON.parse(answer.body)).toEqual({ title: 'About' });
    expect(answer.headers['access-control-allow-origin']).toBe('*');
    expect(answer.headers['set-cookie']).toBeUndefined();
    expect(JSON.stringify(answer)).not.toContain(TOKEN_A);
    expect(sent.at(-1)).toEqual({ project: 'a', url: 'https://cms.example/entries/about', address: '93.184.216.34', auth: `Bearer ${TOKEN_A}` });
  });

  test('a token works only for the project that set it', async () => {
    await setUp();
    const before = sent.length;
    const other = await call('b', 'cms.entry', { slug: 'about' });
    expect(other.status).toBe(500);
    expect(other.body).not.toContain(TOKEN_A);
    expect(sent.length).toBe(before);
  });

  test('a write, a visitor call, a public call, another method and an unknown name all answer the very same 404, and nothing is sent', async () => {
    await setUp();
    const before = sent.length;
    const unknown = without(await call('a', 'cms.secrets'));
    expect((unknown as { status: number }).status).toBe(404);
    for (const name of ['cms.write', 'cms.named', 'account.me', 'plans.list']) expect([name, without(await call('a', name))]).toEqual([name, unknown]);
    expect(without(await send('/a/gateway/call/cms.entry', { method: 'GET' }))).toEqual(unknown);
    expect(sent.length).toBe(before);
  });

  test("an input cannot leave the API's own address", async () => {
    await setUp();
    for (const slug of ['a/b', '//evil.example', '@evil.example']) expect((await call('a', 'cms.entry', { slug })).status).toBe(200);
    const before = sent.length;
    expect((await call('a', 'cms.entry', { slug: '../../admin' })).status).toBe(400);
    expect(sent).toHaveLength(before);
    for (const one of sent.filter(item => item.project === 'a')) expect(new URL(one.url).origin).toBe('https://cms.example');
  });

  test('a redirect is never followed', async () => {
    await setUp();
    reply = () => new Response(null, { status: 302, headers: { location: 'https://evil.example/' } });
    const before = sent.length;
    expect((await call('a', 'cms.entry', { slug: 'x' })).status).toBe(502);
    expect(sent.length).toBe(before + 1);
  });

  test(`one caller gets at most ${CALLS_A_MINUTE} calls a minute`, async () => {
    await setUp();
    const statuses: number[] = [];
    for (let index = 0; index < CALLS_A_MINUTE + 5; index += 1) statuses.push((await call('a', 'cms.entry', { slug: 'x' }, { 'x-forwarded-for': `172.20.${caller}.1` })).status);
    caller += 1;
    expect(statuses).toContain(429);
    expect(statuses.filter(status => status === 200).length).toBeLessThanOrEqual(CALLS_A_MINUTE);
  });

  test('taking the tokens away leaves none', async () => {
    await setUp();
    expect((await send('/a/gateway/tokens', { method: 'DELETE', headers: { authorization: 'Bearer owner' } })).status).toBe(200);
    expect(await listed('a')).toEqual({ secrets: [], settings: [] });
  });
});

describe('a token goes only where it was set to go (security review)', () => {
  test("changing an API's address is the owner's or the maintainer's act, not any writer's", async () => {
    await setUp();
    const refused = await setTokens('a', { settings: { 'cms.url': 'https://cms-two.example' } }, 'writer');
    expect(refused.status).toBe(403);
    expect(await listed('a')).toEqual({ secrets: ['cms.token'], settings: ['cms.url'] });
  });

  test('a new address clears the token, so the next call carries none to it', async () => {
    await setUp();
    const moved = await setTokens('a', { settings: { 'cms.url': 'https://cms-two.example' } }, 'owner');
    expect(moved.status).toBe(200);
    expect(JSON.parse(moved.body)).toEqual({ secrets: [], settings: ['cms.url'], cleared: ['cms.token'] });
    const before = sent.length;
    expect((await call('a', 'cms.entry', { slug: 'about' })).status).toBe(500);
    expect(sent.length).toBe(before);
  });

  test('the same request may move the address and give the token again', async () => {
    await setUp();
    expect((await setTokens('a', { settings: { 'cms.url': 'https://cms-two.example' }, secrets: { 'cms.token': TOKEN_A } }, 'owner')).status).toBe(200);
    expect((await call('a', 'cms.entry', { slug: 'about' })).status).toBe(200);
    expect(sent.at(-1)?.url).toBe('https://cms-two.example/entries/about');
  });

  test('a definition that points the token at another address setting clears it too', async () => {
    await setUp();
    definitions['a'] = withCms('cms.other');
    const before = sent.length;
    expect((await call('a', 'cms.entry', { slug: 'about' })).status).toBe(500);
    expect(sent.length).toBe(before);
    expect(await listed('a')).toEqual({ secrets: [], settings: [] });
  });
});

/** The sample's content service, with a header whose value is an ordinary setting that any writer may set. */
function withRegion(base = 'cms.url'): Definition {
  const definition = withCms(base);
  return { ...definition, contract: { ...definition.contract, calls: { ...definition.contract.calls, 'cms.entry': { ...(definition.contract.calls['cms.entry'] as Call), headers: { 'X-Region': { $setting: 'cms.region' } } } } } };
}

describe("a setting is an API's address only when an owner set it as one (0058, #383)", () => {
  test('a writer cannot set an ordinary setting and then point an API at it', async () => {
    await setUp();
    definitions['a'] = withRegion();
    expect((await setTokens('a', { settings: { 'cms.region': 'https://cms-two.example' } }, 'writer')).status).toBe(200);
    // Any writer may change an API through the door, so the address is held here.
    definitions['a'] = withRegion('cms.region');
    expect((await setTokens('a', { secrets: { 'cms.token': TOKEN_A } }, 'owner')).status).toBe(200);
    const before = sent.length;
    expect((await call('a', 'cms.entry', { slug: 'about' })).status).toBe(500);
    expect(sent.length).toBe(before);
    expect(await listed('a')).toEqual({ secrets: ['cms.token'], settings: [] });
  });

  test('a value a writer changed while no API used it as an address is not one again', async () => {
    await setUp();
    definitions['a'] = { ...withRegion('cms.other'), contract: { ...withRegion('cms.other').contract, calls: { ...withRegion('cms.other').contract.calls, 'cms.entry': { ...(withRegion().contract.calls['cms.entry'] as Call), headers: { 'X-Region': { $setting: 'cms.url' } } } } } };
    expect((await setTokens('a', { settings: { 'cms.url': 'https://cms-two.example' } }, 'writer')).status).toBe(200);
    definitions['a'] = withCms();
    expect((await setTokens('a', { secrets: { 'cms.token': TOKEN_A } }, 'owner')).status).toBe(200);
    const before = sent.length;
    expect((await call('a', 'cms.entry', { slug: 'about' })).status).toBe(500);
    expect(sent.length).toBe(before);
  });

  test('once the owner sets the address, the call goes there', async () => {
    await setUp();
    definitions['a'] = withCms('cms.region');
    expect((await setTokens('a', { settings: { 'cms.region': 'https://cms-two.example' }, secrets: { 'cms.token': TOKEN_A } }, 'owner')).status).toBe(200);
    expect((await call('a', 'cms.entry', { slug: 'about' })).status).toBe(200);
    expect(sent.at(-1)?.url).toBe('https://cms-two.example/entries/about');
  });
});

describe('an address is approved for the APIs it was set for (0058, #383)', () => {
  /** The sample with a second site-token API reading the same address setting, with a token of its own. */
  function withSecond(): Definition {
    const definition = withCms();
    return {
      ...definition,
      contract: {
        ...definition.contract,
        apis: { ...definition.contract.apis, shop: { purpose: 'Shop.', base: { $setting: 'cms.url' }, session: { source: 'site-token', token: { $secret: 'shop.token' } } } },
        calls: { ...definition.contract.calls, 'shop.all': { purpose: 'All.', backend: { method: 'GET', path: '/all', api: 'shop' }, returns: { type: 'object' } } },
      },
    };
  }

  test('a new API on it waits for an owner, and the first keeps working', async () => {
    await setUp();
    definitions['a'] = withSecond();
    expect((await setTokens('a', { secrets: { 'shop.token': 'stand-in-shop' } }, 'writer')).status).toBe(200);
    let before = sent.length;
    expect((await call('a', 'shop.all')).status).toBe(500);
    expect(sent.length).toBe(before);
    expect((await call('a', 'cms.entry', { slug: 'about' })).status).toBe(200);
    expect(logged.join('\n')).toContain('"shop"');
    expect((await setTokens('a', { settings: { 'cms.url': 'https://cms.example' } }, 'owner')).status).toBe(200);
    expect((await setTokens('a', { secrets: { 'shop.token': 'stand-in-shop' } }, 'writer')).status).toBe(200);
    before = sent.length;
    expect((await call('a', 'shop.all')).status).toBe(200);
    expect(sent.length).toBe(before + 1);
  });
});

describe('a token is never sent to a private address (security review)', () => {
  test('every private, loopback, link-local and metadata form is refused; public addresses pass', () => {
    const blocked = ['127.0.0.1', '127.1.2.3', '10.0.0.1', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255', '::', '::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:a9fe:a9fe', '::127.0.0.1', '64:ff9b::a9fe:a9fe', '2002:7f00:1::1', '2001::1', 'fc00::1', 'fd00:ec2::254', 'fe80::1', 'fe80::1%en0', 'ff02::1', '2001:db8::1', 'not-an-address'];
    for (const address of blocked) expect([address, isBlockedAddress(address)]).toEqual([address, true]);
    for (const address of ['93.184.216.34', '8.8.8.8', '2606:4700::1111', '::ffff:93.184.216.34', '2002:5db8:d822::1']) expect([address, isBlockedAddress(address)]).toEqual([address, false]);
  });

  test('an address that is, or resolves to, a private one is refused when it is set', async () => {
    await setUp();
    dns.set('inside.example', ['10.0.0.5']);
    dns.set('metadata.example', ['169.254.169.254']);
    dns.set('mixed.example', ['93.184.216.34', '::1']);
    dns.set('mapped.example', ['::ffff:127.0.0.1']);
    for (const address of ['https://127.0.0.1', 'https://[::1]', 'https://[::ffff:7f00:1]', 'https://inside.example', 'https://metadata.example', 'https://mixed.example', 'https://mapped.example', 'https://nowhere.example', 'https://user:pass@cms.example']) {
      const answer = await setTokens('a', { settings: { 'cms.url': address } }, 'owner');
      expect([address, answer.status]).toEqual([address, 400]);
    }
    expect(await listed('a')).toEqual({ secrets: ['cms.token'], settings: ['cms.url'] });
  });

  test('a name that answers a private address later is refused at the call, and nothing is sent (DNS rebinding)', async () => {
    await setUp();
    dns.set('cms.example', ['127.0.0.1']);
    const before = sent.length;
    expect([502, 504]).toContain((await call('a', 'cms.entry', { slug: 'about' })).status);
    expect(sent.length).toBe(before);
  });

  test('the connection goes to the address that was checked in the same request', async () => {
    await setUp();
    dns.set('cms.example', ['93.184.216.99']);
    expect((await call('a', 'cms.entry', { slug: 'about' })).status).toBe(200);
    expect(sent.at(-1)?.address).toBe('93.184.216.99');
  });
});

describe('security review 1, on the registry', () => {
  test('the pinned request always says the API host, and sends only allowed headers', () => {
    const headers = pinnedHeaders(new URL('https://cms.example:8443/entries'), { headers: { host: 'attacker.example', authorization: 'Bearer x', 'x-http-method-override': 'DELETE', 'x-api-version': '2', 'transfer-encoding': 'chunked' } });
    expect(headers).toEqual({ host: 'cms.example:8443', authorization: 'Bearer x', 'x-api-version': '2' });
  });

  test('a writer who changes what a call reads clears the token: its path, fixed values or header settings', async () => {
    for (const change of [
      (d: Definition): Definition => ({ ...d, contract: { ...d.contract, calls: { ...d.contract.calls, 'cms.entry': { ...(d.contract.calls['cms.entry'] as Call), backend: { method: 'GET', path: '/drafts/{slug}', api: 'cms' } } } } }),
      (d: Definition): Definition => ({ ...d, contract: { ...d.contract, calls: { ...d.contract.calls, 'cms.all': { purpose: 'Everything.', backend: { method: 'GET', path: '/everything', api: 'cms' }, returns: { type: 'object' } } } } }),
      (d: Definition): Definition => ({ ...d, contract: { ...d.contract, calls: { ...d.contract.calls, 'cms.entry': { ...(d.contract.calls['cms.entry'] as Call), fixed: { preview: true } } } } }),
      // Widening what a call takes forwards new fields with the token.
      (d: Definition): Definition => ({ ...d, contract: { ...d.contract, calls: { ...d.contract.calls, 'cms.entry': { ...(d.contract.calls['cms.entry'] as Call), takes: { type: 'object', properties: { slug: { type: 'string' }, draft: { type: 'boolean' } }, required: ['slug'] } } } } }),
      (d: Definition): Definition => ({ ...d, contract: { ...d.contract, calls: { ...d.contract.calls, 'cms.entry': { ...(d.contract.calls['cms.entry'] as Call), wait: 15000 } } } }),
      // A stray key beside a reference is part of what is bound: nothing about a reference is dropped.
      (d: Definition): Definition => ({ ...d, contract: { ...d.contract, apis: { ...d.contract.apis, cms: { ...(d.contract.apis?.['cms'] as Api), session: { source: 'site-token', token: { $secret: 'cms.token', also: 'x' } as never } } } } }),
      (d: Definition): Definition => ({ ...d, contract: { ...d.contract, apis: { ...d.contract.apis, cms: { ...(d.contract.apis?.['cms'] as Api), base: { $setting: 'cms.url', prefix: 'https://' } as never } } } }),
    ]) {
      await setUp();
      definitions['a'] = change(definitions['a'] as Definition);
      const before = sent.length;
      expect((await call('a', 'cms.entry', { slug: 'about' })).status).toBe(500);
      expect(sent.length).toBe(before);
      expect(await listed('a')).toEqual({ secrets: [], settings: ['cms.url'] });
    }
    // A header's setting is bound by its value too.
    await setUp();
    definitions['a'] = { ...withCms(), contract: { ...withCms().contract, calls: { ...withCms().contract.calls, 'cms.entry': { ...(withCms().contract.calls['cms.entry'] as Call), headers: { 'X-Api-Version': { $setting: 'cms.version' } } } } } };
    await setTokens('a', { settings: { 'cms.version': '1' }, secrets: { 'cms.token': TOKEN_A } }, 'writer');
    expect(await listed('a')).toEqual({ secrets: ['cms.token'], settings: ['cms.url', 'cms.version'] });
    await setTokens('a', { settings: { 'cms.version': '2' } }, 'writer');
    expect(await listed('a')).toEqual({ secrets: [], settings: ['cms.url', 'cms.version'] });
  });

  test("taking every value away is the owner's act, not any writer's", async () => {
    await setUp();
    expect((await send('/a/gateway/tokens', { method: 'DELETE', headers: { authorization: 'Bearer writer' } })).status).toBe(403);
    expect(await listed('a')).toEqual({ secrets: ['cms.token'], settings: ['cms.url'] });
  });

  test('IPv4 inside IPv6 is checked in every form: translated ::ffff:0:0/96 and ISATAP too', () => {
    for (const address of ['::ffff:0:7f00:1', '::ffff:0:a00:1', '2600::5efe:7f00:1', '2600::200:5efe:a9fe:a9fe']) expect([address, isBlockedAddress(address)]).toEqual([address, true]);
    expect(isBlockedAddress('2600::5efe:5db8:d822')).toBe(false);
  });

  test('a name that never resolves is given up when the call runs out of time', async () => {
    const started = Date.now();
    const hang = pinnedFetch(() => new Promise(() => undefined), async () => new Response('{}'));
    await expect(hang('https://slow.example/x', { signal: AbortSignal.timeout(50) })).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test('every field of a call or an API that the gateway reads to make a call is in the token binding, by construction', async () => {
    // Each card is watched: every field the gateway reads, at any depth, is noted by its top-level name.
    const read = { call: new Set<string>(), api: new Set<string>() };
    const watched = <T extends object>(card: T, into: Set<string>): T => {
      const deep = (value: unknown, top: string | undefined): unknown =>
        typeof value !== 'object' || value === null
          ? value
          : new Proxy(value, {
              get(target, key, receiver) {
                if (typeof key === 'string') into.add(top ?? key);
                return deep(Reflect.get(target, key, receiver), top ?? (typeof key === 'string' ? key : undefined));
              },
              ownKeys(target) {
                if (top !== undefined) into.add(top);
                return Reflect.ownKeys(target);
              },
            });
      return deep(card, undefined) as T;
    };
    const definition = withCms();
    const api = definition.contract.apis?.['cms'] as Api;
    const entry = { ...(definition.contract.calls['cms.entry'] as Call), headers: { 'X-Api-Version': { $setting: 'cms.version' } }, fixed: { locale: 'en' }, wait: 3000 } as Call;
    const made = createGateway({
      contract: { calls: { 'cms.entry': watched(entry, read.call) }, apis: { cms: watched(api, read.api) } },
      settings: { 'cms.url': 'https://cms.example', 'cms.version': '2' },
      secrets: { 'cms.token': TOKEN_A },
      only: { sources: ['site-token'], methods: ['GET'], https: true },
      over: () => false,
      fetch: async () => Response.json({}),
    });
    const answer = await made.handle(new Request('https://registry.example/ir-gateway/call/cms.entry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input: { slug: 'about' } }) }));
    expect(answer.status).toBe(200);
    expect(read.call.size).toBeGreaterThan(3);
    // Whatever the gateway read, the binding holds: no field it reads is one the binding leaves out.
    expect([...read.call].filter(field => UNBOUND_CALL_FIELDS.includes(field))).toEqual([]);
    expect([...read.api].filter(field => UNBOUND_API_FIELDS.includes(field))).toEqual([]);
  });
});
