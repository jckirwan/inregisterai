import * as script from '../../generate/src/plain-script.ts';
import { afterAll, describe, expect, setDefaultTimeout, spyOn, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { changedKey } from '@inregister/definition';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import { addressGroup } from '../src/rate.ts';
import { startLiveFor } from '../src/serve.ts';

setDefaultTimeout(120_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];
const BACKEND = 'backend-key-for-tests';
const HOST = 'demo.example';

/** A copy of the sample inside the repository, with the code paths of its cards rewritten to still reach the product. */
function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-limits-${crypto.randomUUID().slice(0, 8)}`);
  made.push(tmp);
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  for (const [folder, from, to] of [
    [join(tmp, 'definition', 'atoms'), '"../../packages/', '"../../../../packages/'],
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

async function start(): Promise<{ live: Live; registry: Registry }> {
  const registry = new Registry(copySample());
  const live = await startLiveFor(registry, SOURCE_LIVE, { behindProxy: true, public: { hosts: [HOST], writeKey: 'write-key-for-tests', backendKey: BACKEND } });
  lives.push(live);
  return { live, registry };
}

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function send(live: Live, path: string, options: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: live.port, path, method: options.method ?? 'GET', headers: { host: HOST, ...options.headers } }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

const until = async (check: () => boolean): Promise<void> => {
  const end = Date.now() + 20_000;
  while (!check()) {
    if (Date.now() > end) throw new Error('timed out');
    await Bun.sleep(10);
  }
};

interface Seen {
  type?: string;
  key?: string;
  value?: string;
  version?: number;
}

/** `from` is the client address a proxy would have added. */
async function connect(live: Live, from = '203.0.113.1'): Promise<{ socket: WebSocket; seen: Seen[] }> {
  const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { host: HOST, 'x-forwarded-for': from } });
  const seen: Seen[] = [];
  socket.on('message', data => seen.push(JSON.parse(data.toString()) as Seen));
  await new Promise<void>(resolve => socket.once('open', () => resolve()));
  return { socket, seen };
}

/** A well-formed hash that names no real entry. */
const hash = (index: number): string => index.toString(16).padStart(64, '0');

describe('changed keys are held only while a socket follows them', () => {
  test('a plain GET answers and keeps nothing', async () => {
    const { live } = await start();
    for (let index = 0; index < 5; index += 1) {
      const reply = await send(live, `/state/${encodeURIComponent(changedKey('plans.list', hash(index)))}`);
      expect(reply.status).toBe(200);
      expect(JSON.parse(reply.body)).toMatchObject({ value: '0', version: 1 });
    }
    expect(live.heldChanged()).toBe(0);
  });

  test('a socket holds the key, and the last one to leave lets it go', async () => {
    const { live } = await start();
    const key = changedKey('plans.list', hash(1));
    const one = await connect(live);
    const two = await connect(live);
    one.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [key] }));
    two.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [key] }));
    await until(() => one.seen.some(message => message.key === key) && two.seen.some(message => message.key === key));
    expect(live.heldChanged()).toBe(1);
    one.socket.close();
    await until(() => live.watching(key) === 1);
    expect(live.heldChanged()).toBe(1);
    two.socket.send(JSON.stringify({ v: 1, type: 'unsubscribe', keys: [key] }));
    await until(() => live.heldChanged() === 0);
    two.socket.close();
  });

  test('a closed socket lets its keys go', async () => {
    const { live } = await start();
    const keys = [changedKey('plans.list', hash(2)), changedKey('plans.list', 'any')];
    const { socket, seen } = await connect(live);
    socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys }));
    await until(() => seen.length >= 2);
    expect(live.heldChanged()).toBe(2);
    socket.close();
    await until(() => live.heldChanged() === 0);
  });

  test('a signal for a key nobody follows is counted but not held, and a later follower sees the count', async () => {
    const { live } = await start();
    const reply = await send(live, '/changed', { method: 'POST', headers: { authorization: `Bearer ${BACKEND}`, 'content-type': 'application/json' }, body: JSON.stringify({ changes: [{ call: 'plans.list', version: 1 }] }) });
    expect(reply.status).toBe(202);
    await Bun.sleep(400);
    expect(live.heldChanged()).toBe(0);
    const key = changedKey('plans.list');
    expect(JSON.parse((await send(live, `/state/${encodeURIComponent(key)}`)).body)).toMatchObject({ value: expect.stringMatching(/^1:[0-9a-f]{32}$/), version: 2 });
    const { socket, seen } = await connect(live);
    socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [key] }));
    await until(() => seen.some(message => message.key === key));
    expect(seen.find(message => message.key === key)).toMatchObject({ value: expect.stringMatching(/^1:[0-9a-f]{32}$/), version: 2 });
    socket.close();
    await until(() => live.heldChanged() === 0);
  });

  test('one address can follow 20 keys; a second address still gets its signals', async () => {
    const { live } = await start();
    const greedy = await connect(live, '198.51.100.9');
    greedy.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: Array.from({ length: 30 }, (_, index) => changedKey('plans.list', hash(index))) }));
    await until(() => greedy.seen.length >= 30);
    expect(live.heldChanged()).toBe(20);
    const refused = greedy.seen.filter(message => message.type === 'error');
    expect(refused.length).toBe(10);
    expect(JSON.stringify(refused[0])).toContain('One address can follow 20');
    // The same address may follow a key it already follows from another socket.
    const again = await connect(live, '198.51.100.9');
    again.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [changedKey('plans.list', hash(0))] }));
    await until(() => again.seen.length >= 1);
    expect(again.seen[0]?.type).toBe('state');
    // Another address is not held back, and hears a signal.
    const other = await connect(live, '192.0.2.44');
    const key = changedKey('plans.list');
    other.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [key] }));
    await until(() => other.seen.some(message => message.key === key));
    const signal = await send(live, '/changed', { method: 'POST', headers: { authorization: `Bearer ${BACKEND}`, 'content-type': 'application/json' }, body: JSON.stringify({ changes: [{ call: 'plans.list', version: 1 }] }) });
    expect(signal.status).toBe(202);
    await until(() => other.seen.filter(message => message.key === key).length >= 2);
    expect(other.seen.filter(message => message.key === key)[1]?.value).toMatch(/^1:[0-9a-f]{32}$/);
    // Leaving gives the share back.
    greedy.socket.close();
    again.socket.close();
    await until(() => live.heldChanged() === 1);
    other.socket.close();
    await until(() => live.heldChanged() === 0);
  });

  test('at the total, every key followed: a newcomer is refused and nobody is dropped; a key that names nothing costs nothing', async () => {
    const { live } = await start();
    const sockets: { socket: WebSocket; seen: Seen[] }[] = [];
    // 50 addresses of 20 keys each is exactly 1000.
    for (let at = 0; at < 50; at += 1) {
      const one = await connect(live, `198.51.100.${at + 1}`);
      sockets.push(one);
      one.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: Array.from({ length: 20 }, (_, index) => changedKey('plans.list', hash(at * 100 + index))) }));
      await until(() => one.seen.length >= 20);
    }
    expect(live.heldChanged()).toBe(1000);
    expect(sockets.every(one => one.seen.every(message => message.type === 'state'))).toBe(true);
    const newcomer = await connect(live, '192.0.2.99');
    // A key that names nothing is answered as such, and lets go of nothing.
    newcomer.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: ['changed:team.invite'] }));
    await until(() => newcomer.seen.length >= 1);
    expect(JSON.stringify(newcomer.seen[0])).toContain('There is no state');
    // A real one is refused with the pool-full answer.
    const wanted = changedKey('plans.list', hash(900_000));
    newcomer.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [wanted] }));
    await until(() => newcomer.seen.length >= 2);
    expect(newcomer.seen[1]).toMatchObject({ type: 'error', key: wanted });
    expect(JSON.stringify(newcomer.seen[1])).toContain('Try again later');
    expect(live.heldChanged()).toBe(1000);
    await Bun.sleep(200);
    expect(sockets.flatMap(one => one.seen.filter(message => message.type !== 'state')).length).toBe(0);
    // Once a socket leaves, there is room again.
    sockets[1]?.socket.close();
    await until(() => live.heldChanged() === 980);
    newcomer.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [wanted] }));
    await until(() => newcomer.seen.length >= 3);
    expect(newcomer.seen[2]).toMatchObject({ type: 'state', key: wanted });
    for (const one of [...sockets, newcomer]) one.socket.close();
    await until(() => live.heldChanged() === 0);
  });

  test('two IPv6 addresses in one /64 share one quota', async () => {
    const { live } = await start();
    const one = await connect(live, '2001:db8:1:2::1');
    const two = await connect(live, '2001:db8:1:2:ffff::9');
    for (const [at, socket] of [one, two].entries()) {
      socket.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: Array.from({ length: 10 }, (_, index) => changedKey('plans.list', hash(at * 10 + index))) }));
      await until(() => socket.seen.length >= 10);
    }
    const three = await connect(live, '2001:db8:1:2:abcd::5');
    three.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: Array.from({ length: 10 }, (_, index) => changedKey('plans.list', hash(100 + index))) }));
    await until(() => three.seen.length >= 10);
    expect(three.seen.every(message => message.type === 'error')).toBe(true);
    expect(live.heldChanged()).toBe(20);
    // Another /64 has a quota of its own.
    const other = await connect(live, '2001:db8:1:3::1');
    other.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [changedKey('plans.list', hash(9999))] }));
    await until(() => other.seen.length >= 1);
    expect(other.seen[0]?.type).toBe('state');
    for (const each of [one, two, three, other]) each.socket.close();
    await until(() => live.heldChanged() === 0);
  });

  test('an address that starts too many follows in a minute is told to wait', async () => {
    const { live } = await start();
    const { socket, seen } = await connect(live, '198.51.100.77');
    const told = (): boolean => seen.some(message => message.type === 'error' && JSON.stringify(message).includes('a minute'));
    for (let round = 0; round < 45 && !told(); round += 1) {
      const keys = Array.from({ length: 20 }, (_, index) => changedKey('plans.list', hash(round * 20 + index)));
      const before = seen.length;
      socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys }));
      await until(() => seen.length >= before + 20);
      socket.send(JSON.stringify({ v: 1, type: 'unsubscribe', keys }));
      await until(() => live.heldChanged() === 0);
    }
    expect(told()).toBe(true);
    socket.close();
  });

  test('a plain GET never holds a key, even at the total', async () => {
    const { live } = await start();
    for (let index = 0; index < 20; index += 1) expect((await send(live, `/state/${encodeURIComponent(changedKey('plans.list', hash(7000 + index)))}`)).status).toBe(200);
    expect(live.heldChanged()).toBe(0);
  });

  test('reading guessed change keys over GET is held to the same rate as following them, and other keys are not', async () => {
    const { live } = await start();
    const from = { 'x-forwarded-for': '198.51.100.77' };
    const ask = (key: string, headers: Record<string, string>) => send(live, `/state/${encodeURIComponent(key)}`, { headers });
    for (let index = 0; index < 600; index += 1) expect((await ask(changedKey('plans.list', hash(index)), from)).status).toBe(200);
    expect((await ask(changedKey('plans.list', hash(600)), from)).status).toBe(429);
    expect((await ask('plan', from)).status).toBe(200);
    expect((await ask(changedKey('plans.list', hash(600)), { 'x-forwarded-for': '198.51.100.78' })).status).toBe(200);
  });
});

describe('addressGroup', () => {
  test('IPv4 stays as it is, a mapped one is IPv4, and IPv6 is grouped by its /64', () => {
    expect(addressGroup('203.0.113.5')).toBe('203.0.113.5');
    expect(addressGroup('::ffff:203.0.113.5')).toBe('203.0.113.5');
    expect(addressGroup('2001:db8:1:2::1')).toBe(addressGroup('2001:0DB8:0001:0002:aaaa:bbbb:cccc:dddd'));
    expect(addressGroup('2001:db8:1:2::1')).not.toBe(addressGroup('2001:db8:1:3::1'));
    expect(addressGroup('::1')).toBe('0:0:0:0::/64');
    expect(addressGroup('unknown')).toBe('unknown');
  });
});

describe('an owner script is made once per registry version', () => {
  test('the second ask is not made again, and a change to the registry makes it again', async () => {
    const { live, registry } = await start();
    const transformed = spyOn(script, 'plainScript');
    try {
      const first = await send(live, '/owners/signup.js');
      expect(first.status).toBe(200);
      const after = transformed.mock.calls.length;
      expect(after).toBeGreaterThan(0);
      expect((await send(live, '/owners/signup.js')).body).toBe(first.body);
      expect((await send(live, '/owners/signup.js')).status).toBe(200);
      expect(transformed.mock.calls.length).toBe(after);
      expect((await send(live, '/owners/nothing.js')).status).toBe(404);
      expect(registry.register({ brands: { a: { '--color-action': '#123456' } } }).accepted).toBe(true);
      expect((await send(live, '/owners/signup.js')).body).toBe(first.body);
      expect(transformed.mock.calls.length).toBe(after * 2);
    } finally {
      transformed.mockRestore();
    }
  });
});
