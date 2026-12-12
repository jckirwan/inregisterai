import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { changedKey, entryHash } from '@inregister/definition';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import { startLiveFor } from '../src/serve.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];
const BACKEND = 'backend-key-for-tests';
const WRITE = 'write-key-for-tests';

/** A copy of the sample inside the repository, with the code paths of its cards rewritten to still reach the product. */
function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-changed-${crypto.randomUUID().slice(0, 8)}`);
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

async function start(backendKey: string | undefined): Promise<Live> {
  const registry = new Registry(copySample());
  const live = await startLiveFor(registry, SOURCE_LIVE, { public: { hosts: ['demo.example'], writeKey: WRITE, ...(backendKey === undefined ? {} : { backendKey }) } });
  lives.push(live);
  return live;
}

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function post(live: Live, body: unknown, headers: Record<string, string> = {}, method = 'POST'): Promise<{ status: number; body: string; headers: Record<string, string | string[] | undefined> }> {
  return new Promise((resolve, reject) => {
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    const req = request({ host: '127.0.0.1', port: live.port, path: '/changed', method, headers: { host: 'demo.example', 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(text)), ...headers } }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8'), headers: response.headers }));
    });
    req.on('error', reject);
    req.end(text);
  });
}

const bearer = (key: string): Record<string, string> => ({ authorization: `Bearer ${key}` });
const ONE = { changes: [{ call: 'plans.list' }] };

describe('POST /changed: who may send it', () => {
  test('with no backend key set the route is 404', async () => {
    const live = await start(undefined);
    expect((await post(live, ONE, bearer(BACKEND))).status).toBe(404);
  });

  test('no key is 401, and the write key is 401 too', async () => {
    const live = await start(BACKEND);
    expect((await post(live, ONE)).status).toBe(401);
    expect((await post(live, ONE, bearer(WRITE))).status).toBe(401);
    expect((await post(live, ONE, bearer('nope'))).status).toBe(401);
  });

  test('a request that carries an Origin is 403, even with the right key', async () => {
    const live = await start(BACKEND);
    expect((await post(live, ONE, { ...bearer(BACKEND), origin: 'https://evil.example' })).status).toBe(403);
  });

  test('the backend key changes nothing else: the door refuses it for a change to the definition', async () => {
    const live = await start(BACKEND);
    const reply = await new Promise<number>((resolve, reject) => {
      const text = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
      const req = request({ host: '127.0.0.1', port: live.port, path: '/mcp', method: 'POST', headers: { host: 'demo.example', 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...bearer(BACKEND) } }, response => {
        response.resume();
        resolve(response.statusCode ?? 0);
      });
      req.on('error', reject);
      req.end(text);
    });
    expect(reply).toBe(401);
  });

  test('only POST is answered', async () => {
    const live = await start(BACKEND);
    expect((await post(live, ONE, bearer(BACKEND), 'GET')).status).toBe(405);
  });
});

describe('POST /changed: what the message says', () => {
  test('a message that does not fit is 400 with what is wrong', async () => {
    const live = await start(BACKEND);
    const headers = bearer(BACKEND);
    expect((await post(live, 'not json', headers)).status).toBe(400);
    expect((await post(live, {}, headers)).status).toBe(400);
    expect((await post(live, { changes: [] }, headers)).status).toBe(400);
    const unknown = await post(live, { changes: [{ call: 'team.invite' }] }, headers);
    expect(unknown.status).toBe(400);
    expect(unknown.body).toContain('changes');
    const field = await post(live, { changes: [{ call: 'plans.list', where: { teamId: 'x' } }] }, headers);
    expect(field.status).toBe(400);
    expect(field.body).toContain('teamId');
    expect((await post(live, { changes: Array.from({ length: 51 }, () => ({ call: 'plans.list' })) }, headers)).status).toBe(400);
  });

  test('a message over 8 KB is 413', async () => {
    const live = await start(BACKEND);
    expect((await post(live, { changes: [{ call: 'plans.list', where: { pad: 'x'.repeat(9000) } }] }, bearer(BACKEND))).status).toBe(413);
  });

  test('more than 120 messages a minute is 429 with Retry-After', async () => {
    const live = await start(BACKEND);
    let last = 0;
    let retry: unknown;
    for (let turn = 0; turn < 125; turn += 1) {
      const reply = await post(live, ONE, bearer(BACKEND));
      last = reply.status;
      retry = reply.headers['retry-after'];
      if (last === 429) break;
    }
    expect(last).toBe(429);
    expect(retry).toBeDefined();
  });
});

describe('what a signal does on /live', () => {
  test('a subscriber to the call key hears one change, with a count and never the data', async () => {
    const live = await start(BACKEND);
    const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { host: 'demo.example' } });
    const seen: { key?: string; value?: string; version?: number; type?: string }[] = [];
    socket.on('message', data => seen.push(JSON.parse(data.toString()) as (typeof seen)[number]));
    await new Promise<void>(resolve => socket.once('open', () => resolve()));
    const key = changedKey('plans.list');
    socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [key, changedKey('plans.list', 'any')] }));
    const until = async (check: () => boolean): Promise<void> => {
      const end = Date.now() + 10_000;
      while (!check()) {
        if (Date.now() > end) throw new Error('timed out');
        await Bun.sleep(10);
      }
    };
    await until(() => seen.some(message => message.key === key));
    expect(seen.find(message => message.key === key)?.value).toBe('0');
    // Two signals close together are joined into one send.
    expect((await post(live, ONE, bearer(BACKEND))).status).toBe(202);
    expect((await post(live, ONE, bearer(BACKEND))).status).toBe(202);
    await until(() => seen.filter(message => message.key === key).length >= 2);
    await Bun.sleep(400);
    const states = seen.filter(message => message.key === key);
    expect(states.length).toBe(2);
    expect(states[1]?.value).toBe('2');
    expect(JSON.stringify(seen)).not.toContain('Starter');
    // The call's `any` key heard it too.
    expect(seen.some(message => message.key === changedKey('plans.list', 'any') && message.value !== '0')).toBe(true);
    socket.close();
  });

  test('a key for a call that does not declare changes, or with a bad hash, is not a state', async () => {
    const live = await start(BACKEND);
    const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`, { headers: { host: 'demo.example' } });
    const seen: { type?: string; key?: string }[] = [];
    socket.on('message', data => seen.push(JSON.parse(data.toString()) as (typeof seen)[number]));
    await new Promise<void>(resolve => socket.once('open', () => resolve()));
    socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: ['changed:team.invite', 'changed:plans.list:nothex'] }));
    const end = Date.now() + 10_000;
    while (seen.filter(message => message.type === 'error').length < 2 && Date.now() < end) await Bun.sleep(10);
    expect(seen.filter(message => message.type === 'error').length).toBe(2);
    socket.close();
  });
});

describe('the entry hash', () => {
  test('is the same whatever order the fields come in, and leaves out fields not in `by`', async () => {
    const one = await entryHash('team.list', ['b', 'a'], { a: 1, b: 'x', c: 'ignored' });
    const two = await entryHash('team.list', ['a', 'b'], { b: 'x', a: 1 });
    expect(one).toBe(two);
    expect(one).toMatch(/^[0-9a-f]{64}$/);
    expect(await entryHash('team.list', ['a'], { a: 2 })).not.toBe(await entryHash('team.list', ['a'], { a: 1 }));
    expect(await entryHash('plans.list', [], undefined)).not.toBe(await entryHash('team.list', [], undefined));
  });
});
