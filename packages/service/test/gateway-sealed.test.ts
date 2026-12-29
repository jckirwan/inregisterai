/**
 * The gateway's tokens, kept past a restart (record 0136): sealed with the owner's key, opened only for the registry they
 * were sealed for, used only where they were set to go, gone when they should be, and never said. A restart here is a new
 * gateway on the same store. DNS, the API and its token are stand-ins.
 */
import { afterAll, beforeEach, describe, expect, test } from 'bun:test';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import type { Call, Definition } from '@inregister/definition';
import { createRegistryGateway } from '../src/gateway.ts';
import type { RegistryGateway } from '../src/gateway.ts';
import { MemorySealedStore, projectRecord, seal, sealedRecord, tokenKeyFrom, unseal } from '../src/sealed.ts';
import type { SealedStore } from '../src/sealed.ts';
import { runServe } from '../src/serve.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const TOKEN = 'stand-in-token-to-be-kept';
const ADDRESS = 'https://cms.example';
const sample = loadDefinition(join(ROOT, 'definition'));

/** The sample with a content service whose token the registry's gateway holds. */
function withCms(path = '/entries/{slug}'): Definition {
  return {
    ...sample,
    contract: {
      ...sample.contract,
      apis: { cms: { purpose: 'Content.', base: { $setting: 'cms.url' }, session: { source: 'site-token', token: { $secret: 'cms.token' } } } },
      calls: { ...sample.contract.calls, 'cms.entry': { purpose: 'One entry.', backend: { method: 'GET', path, api: 'cms' }, takes: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] }, returns: { type: 'object' } } as Call },
    },
  };
}

const KEY = randomBytes(32);
const servers: Server[] = [];
let logged: string[] = [];
let sent: (string | undefined)[] = [];
let definition = withCms();
let clock = Date.now();

beforeEach(() => {
  logged = [];
  sent = [];
  definition = withCms();
  clock = Date.now();
});

afterAll(() => {
  for (const server of servers) server.close();
});

interface Running {
  readonly gateway: RegistryGateway;
  ask(method: string, body?: unknown, as?: 'owner' | 'writer'): Promise<{ status: number; text: string }>;
  call(): Promise<number>;
}

/** Starts a registry's gateway on a store, as a start of the service does. */
async function start(store: SealedStore | undefined, key: Buffer = KEY, name = 'registry'): Promise<Running> {
  const gateway = createRegistryGateway({
    definition: () => definition,
    log: line => logged.push(line),
    now: () => clock,
    resolve: async () => [{ address: '93.184.216.34', family: 4 }],
    connect: async (_url, _address, init) => {
      sent.push(new Headers(init.headers).get('authorization') ?? undefined);
      return Response.json({ title: 'About' });
    },
    ...(store === undefined ? {} : { kept: sealedRecord(store, key, name) }),
  });
  await gateway.open();
  const server = createServer((request, response) => {
    const auth = request.headers.authorization;
    const rest = new URL(request.url ?? '/', 'http://localhost').pathname.split('/').filter(part => part !== '').slice(1);
    void gateway.handle(request, response, rest, { writer: auth !== undefined, owner: auth === 'Bearer owner' });
  });
  servers.push(server);
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/gateway`;
  return {
    gateway,
    async ask(method, body, as = 'owner') {
      const answer = await fetch(`${base}/tokens`, { method, headers: { authorization: `Bearer ${as}` }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      return { status: answer.status, text: await answer.text() };
    },
    async call() {
      const answer = await fetch(`${base}/call/cms.entry`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input: { slug: 'about' } }) });
      await answer.text();
      return answer.status;
    },
  };
}

const SET = { settings: { 'cms.url': ADDRESS }, secrets: { 'cms.token': TOKEN } };
const names = async (running: Running): Promise<unknown> => JSON.parse((await running.ask('GET')).text);

describe('the key', () => {
  test('not set is no key, and 32 bytes in base64 is one', () => {
    expect(tokenKeyFrom(undefined)).toBeUndefined();
    expect(tokenKeyFrom('  ')).toBeUndefined();
    expect(tokenKeyFrom(` ${KEY.toString('base64')}\n`)).toEqual(KEY);
  });

  test('any other shape is a mistake, and the message never repeats what was given', () => {
    for (const bad of ['not-a-key-at-all', randomBytes(16).toString('base64'), randomBytes(33).toString('base64'), KEY.toString('hex'), `${KEY.toString('base64')}!`]) {
      let said = '';
      try {
        tokenKeyFrom(bad);
      } catch (problem) {
        said = String(problem);
      }
      expect(said).toContain('INREGISTER_TOKEN_KEY');
      expect(said).not.toContain(bad);
    }
  });

  test('a hosted registry does not start with a bad one, and what it starts is not handed a good one', async () => {
    const was = process.env['INREGISTER_TOKEN_KEY'];
    try {
      process.env['INREGISTER_TOKEN_KEY'] = 'too-short';
      await expect(runServe([join(ROOT, 'definition'), '--public'], '0.0.0')).rejects.toThrow(/INREGISTER_TOKEN_KEY/);
      process.env['INREGISTER_TOKEN_KEY'] = KEY.toString('base64');
      // This start gets past the key, and stops because the test gives it no way to draw pages.
      await expect(runServe([join(ROOT, 'definition'), '--public'], '0.0.0')).rejects.toThrow(/cannot serve pages/);
      expect(process.env['INREGISTER_TOKEN_KEY']).toBeUndefined();
    } finally {
      if (was === undefined) delete process.env['INREGISTER_TOKEN_KEY'];
      else process.env['INREGISTER_TOKEN_KEY'] = was;
    }
  });
});

describe('sealing', () => {
  test('opens with the same key and name, and the same text never looks the same twice', () => {
    const one = seal(KEY, 'registry', TOKEN);
    expect(one).not.toContain(TOKEN);
    expect(seal(KEY, 'registry', TOKEN)).not.toBe(one);
    expect(unseal(KEY, 'registry', one)).toBe(TOKEN);
  });

  test('another key, another name, a changed byte, a short tag and a cut text open nothing', () => {
    const sealed = seal(KEY, projectRecord('acme'), TOKEN);
    expect(unseal(randomBytes(32), projectRecord('acme'), sealed)).toBeUndefined();
    expect(unseal(KEY, projectRecord('other'), sealed)).toBeUndefined();
    expect(unseal(KEY, 'registry', sealed)).toBeUndefined();
    const [form, nonce, tag, data] = sealed.split('.') as [string, string, string, string];
    const flip = (text: string): string => {
      const bytes = Buffer.from(text, 'base64url');
      bytes[0] = (bytes[0] ?? 0) ^ 1;
      return bytes.toString('base64url');
    };
    const short = Buffer.from(tag, 'base64url').subarray(0, 4).toString('base64url');
    for (const changed of [[form, flip(nonce), tag, data], [form, nonce, flip(tag), data], [form, nonce, tag, flip(data)], [form, nonce, short, data], ['v2', nonce, tag, data], [form, nonce, tag], [form, nonce, tag, data, 'x']]) expect(unseal(KEY, projectRecord('acme'), changed.join('.'))).toBeUndefined();
    expect(unseal(KEY, projectRecord('acme'), '')).toBeUndefined();
  });
});

describe('tokens kept past a restart', () => {
  test('with a key, a registry that starts again calls with the token as before', async () => {
    const store = new MemorySealedStore();
    const first = await start(store);
    expect((await first.ask('PUT', SET)).status).toBe(200);
    const again = await start(store);
    expect(await names(again)).toEqual({ secrets: ['cms.token'], settings: ['cms.url'] });
    expect(await again.call()).toBe(200);
    expect(sent).toEqual([`Bearer ${TOKEN}`]);
  });

  test('with no key, a registry that starts again has none, as before', async () => {
    expect((await (await start(undefined)).ask('PUT', SET)).status).toBe(200);
    expect(await names(await start(undefined))).toEqual({ secrets: [], settings: [] });
  });

  test('the store sees no token, address or name, and nothing said holds a value or the key', async () => {
    const store = new MemorySealedStore();
    const first = await start(store);
    const answers = [await first.ask('PUT', SET), await first.ask('GET')];
    await start(store);
    await start(store, randomBytes(32));
    const kept = [...store.records.values()].join('\n');
    expect(kept).not.toBe('');
    for (const text of [TOKEN, ADDRESS, 'cms.token', 'cms.url']) {
      expect(kept).not.toContain(text);
      expect(kept).not.toContain(Buffer.from(text).toString('base64url'));
    }
    const said = [...logged, ...answers.map(answer => answer.text)].join('\n');
    for (const text of [TOKEN, ADDRESS, KEY.toString('base64'), KEY.toString('hex')]) expect(said).not.toContain(text);
  });

  test("one project's record put in another's place opens nothing", async () => {
    const store = new MemorySealedStore();
    await (await start(store, KEY, projectRecord('acme'))).ask('PUT', SET);
    await store.save(projectRecord('other'), (await store.load(projectRecord('acme'))) as string);
    const other = await start(store, KEY, projectRecord('other'));
    expect(await names(other)).toEqual({ secrets: [], settings: [] });
    expect(logged.filter(line => line.includes('project:other') && line.includes('do not open'))).toHaveLength(1);
  });

  test('another key reads nothing, says so once, and leaves the record for the old one', async () => {
    const store = new MemorySealedStore();
    await (await start(store)).ask('PUT', SET);
    const record = await store.load('registry');
    const other = await start(store, randomBytes(32));
    expect(await names(other)).toEqual({ secrets: [], settings: [] });
    expect(await other.call()).toBe(500);
    // A request that sets nothing leaves the record too.
    expect((await other.ask('PUT', {})).status).toBe(200);
    await other.gateway.close();
    expect(logged.filter(line => line.includes('do not open'))).toHaveLength(1);
    expect(await store.load('registry')).toBe(record);
    expect(await (await start(store)).call()).toBe(200);
  });

  test('a token whose call changed while the registry was down is dropped, and the record is written again', async () => {
    const store = new MemorySealedStore();
    await (await start(store)).ask('PUT', SET);
    definition = withCms('/drafts/{slug}');
    const changed = await start(store);
    expect(await names(changed)).toEqual({ secrets: [], settings: ['cms.url'] });
    expect(await changed.call()).toBe(500);
    expect(sent).toEqual([]);
    // The kept copy lost it too: putting the call back does not bring the token back.
    definition = withCms();
    expect(await names(await start(store))).toEqual({ secrets: [], settings: ['cms.url'] });
  });

  test('an address stays approved only for the APIs an owner set it for', async () => {
    const store = new MemorySealedStore();
    await (await start(store)).ask('PUT', SET);
    const cms = definition.contract.apis?.['cms'];
    definition = { ...definition, contract: { ...definition.contract, apis: { ...definition.contract.apis, shop: { ...cms, purpose: 'Shop.', session: { source: 'site-token', token: { $secret: 'shop.token' } } } as never }, calls: { ...definition.contract.calls, 'cms.entry': { ...(definition.contract.calls['cms.entry'] as Call), backend: { method: 'GET', path: '/entries/{slug}', api: 'shop' } } } } };
    const again = await start(store);
    expect((await again.ask('PUT', { secrets: { 'shop.token': 'stand-in-shop' } }, 'writer')).status).toBe(200);
    expect(await again.call()).toBe(500);
    expect(sent).toEqual([]);
  });

  test('taking every value away takes the kept copy too, also one that does not open', async () => {
    const store = new MemorySealedStore();
    await (await start(store)).ask('PUT', SET);
    expect((await (await start(store, randomBytes(32))).ask('DELETE')).status).toBe(200);
    expect(store.records.size).toBe(0);
    expect(await names(await start(store))).toEqual({ secrets: [], settings: [] });
  });

  test('a token set to null is gone after a restart', async () => {
    const store = new MemorySealedStore();
    const first = await start(store);
    await first.ask('PUT', SET);
    expect((await first.ask('PUT', { secrets: { 'cms.token': null } }, 'writer')).status).toBe(200);
    expect(await names(await start(store))).toEqual({ secrets: [], settings: ['cms.url'] });
  });

  test('a record that is not whole is not used in part', async () => {
    const store = new MemorySealedStore();
    for (const text of ['not json', '{}', JSON.stringify({ v: 1, secrets: [['cms.token', { value: TOKEN }]], settings: [], addresses: [] }), JSON.stringify({ v: 2, secrets: [], settings: [], addresses: [] })]) {
      await store.save('registry', seal(KEY, 'registry', text));
      expect(await names(await start(store))).toEqual({ secrets: [], settings: [] });
    }
  });
});

describe('a store that fails', () => {
  /** A store whose writes fail while `down` is true. */
  class Failing extends MemorySealedStore {
    down = false;
    override async save(name: string, sealed: string): Promise<void> {
      if (this.down) throw new Error('the store is away');
      await super.save(name, sealed);
    }
    override async drop(name: string): Promise<void> {
      if (this.down) throw new Error('the store is away');
      await super.drop(name);
    }
  }

  test('a token taken away is not said to be gone while the kept copy is still there', async () => {
    const store = new Failing();
    const first = await start(store);
    await first.ask('PUT', SET);
    store.down = true;
    expect((await first.ask('DELETE')).status).toBe(503);
    // It is gone here all the same.
    expect(await names(first)).toEqual({ secrets: [], settings: [] });
    store.down = false;
    expect((await first.ask('DELETE')).status).toBe(200);
    expect(store.records.size).toBe(0);
  });

  test('what could not be saved still works, and is saved by a later request or as the service stops', async () => {
    const store = new Failing();
    const first = await start(store);
    store.down = true;
    const refused = await first.ask('PUT', SET);
    expect(refused.status).toBe(503);
    expect(refused.text).not.toContain(TOKEN);
    expect(await first.call()).toBe(200);
    expect(store.records.size).toBe(0);
    store.down = false;
    // Not again at once: a store that is away is not asked on every call.
    expect(await first.call()).toBe(200);
    expect(store.records.size).toBe(0);
    clock += 31_000;
    expect(await first.call()).toBe(200);
    expect(store.records.size).toBe(1);

    const other = new Failing();
    const second = await start(other);
    other.down = true;
    await second.ask('PUT', SET);
    other.down = false;
    await second.gateway.close();
    expect(await names(await start(other))).toEqual({ secrets: ['cms.token'], settings: ['cms.url'] });
  });

  test('a store that cannot be read stops the start, so nothing is written over what it holds', async () => {
    const store = new MemorySealedStore();
    store.load = async () => {
      throw new Error('the store is away');
    };
    await expect(start(store)).rejects.toThrow(/away/);
  });
});

describe('a token with an end', () => {
  const at = (ms: number): string => new Date(clock + ms).toISOString();

  test('is used until then, and is gone after, here and in the store', async () => {
    const store = new MemorySealedStore();
    const first = await start(store);
    const set = await first.ask('PUT', { ...SET, expires: at(60_000) });
    expect(JSON.parse(set.text)).toEqual({ secrets: ['cms.token'], settings: ['cms.url'], expires: { 'cms.token': at(60_000) } });
    const again = await start(store);
    expect(await again.call()).toBe(200);
    clock += 60_001;
    expect(await again.call()).toBe(500);
    expect(sent).toHaveLength(1);
    await again.gateway.close();
    // A clock put back does not bring it back.
    clock -= 60_001;
    expect(await names(await start(store))).toEqual({ secrets: [], settings: ['cms.url'] });
  });

  test('one that ended while the registry was down is not read back', async () => {
    const store = new MemorySealedStore();
    await (await start(store)).ask('PUT', { ...SET, expires: at(60_000) });
    clock += 60_001;
    expect(await names(await start(store))).toEqual({ secrets: [], settings: ['cms.url'] });
  });

  test('works with no key too, and a token set again with no end has none', async () => {
    const running = await start(undefined);
    await running.ask('PUT', { ...SET, expires: at(60_000) });
    await running.ask('PUT', { secrets: { 'cms.token': TOKEN } }, 'writer');
    clock += 60_001;
    expect(await running.call()).toBe(200);
  });

  test('a time that is over, has no zone or is not a time is refused, and so is one with no token', async () => {
    const running = await start(undefined);
    for (const expires of [at(-1), '2099-01-01', '2099-01-01T00:00:00', 'soon', 4_102_444_800_000, null]) expect([expires, (await running.ask('PUT', { ...SET, expires })).status]).toEqual([expires, 400]);
    expect((await running.ask('PUT', { settings: SET.settings, expires: at(60_000) })).status).toBe(400);
    expect(await names(running)).toEqual({ secrets: [], settings: [] });
  });
});
