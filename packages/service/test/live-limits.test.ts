import { afterAll, describe, expect, setDefaultTimeout, spyOn, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { changedKey } from '@inregister/definition';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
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

async function start(): Promise<{ live: Live; registry: Registry }> {
  const registry = new Registry(copySample());
  const live = await startLiveFor(registry, SOURCE_LIVE, { public: { hosts: [HOST], writeKey: 'write-key-for-tests', backendKey: BACKEND } });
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

async function connect(live: Live): Promise<{ socket: WebSocket; seen: Seen[] }> {
  const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { host: HOST } });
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
    const reply = await send(live, '/changed', { method: 'POST', headers: { authorization: `Bearer ${BACKEND}`, 'content-type': 'application/json' }, body: JSON.stringify({ changes: [{ call: 'plans.list' }] }) });
    expect(reply.status).toBe(202);
    await Bun.sleep(400);
    expect(live.heldChanged()).toBe(0);
    const key = changedKey('plans.list');
    expect(JSON.parse((await send(live, `/state/${encodeURIComponent(key)}`)).body)).toMatchObject({ value: '1', version: 2 });
    const { socket, seen } = await connect(live);
    socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [key] }));
    await until(() => seen.some(message => message.key === key));
    expect(seen.find(message => message.key === key)).toMatchObject({ value: '1', version: 2 });
    socket.close();
    await until(() => live.heldChanged() === 0);
  });

  test('past 1000 held keys, a new follow is refused with a clear message and a held one still works', async () => {
    const { live } = await start();
    const sockets: { socket: WebSocket; seen: Seen[] }[] = [];
    // 17 sockets of 64 keys each is 1088 keys.
    for (let at = 0; at < 17; at += 1) {
      const one = await connect(live);
      sockets.push(one);
      one.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: Array.from({ length: 64 }, (_, index) => changedKey('plans.list', hash(at * 64 + index))) }));
      await until(() => one.seen.length >= 64);
    }
    expect(live.heldChanged()).toBe(1000);
    const refused = sockets.flatMap(one => one.seen.filter(message => message.type === 'error'));
    expect(refused.length).toBe(88);
    expect(JSON.stringify(refused[0])).toContain('Try again later');
    // The same key from another socket is already held, so it is not refused.
    const extra = await connect(live);
    const held = changedKey('plans.list', hash(0));
    extra.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [held] }));
    await until(() => extra.seen.length >= 1);
    expect(extra.seen[0]?.type).toBe('state');
    // A plain GET is not counted and not refused.
    expect((await send(live, `/state/${encodeURIComponent(changedKey('plans.list', hash(5000)))}`)).status).toBe(200);
    for (const one of [...sockets, extra]) one.socket.close();
    await until(() => live.heldChanged() === 0);
  });
});

describe('an owner script is made once per registry version', () => {
  test('the second ask is not made again, and a change to the registry makes it again', async () => {
    const { live, registry } = await start();
    const transformed = spyOn(Bun.Transpiler.prototype, 'transformSync');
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
