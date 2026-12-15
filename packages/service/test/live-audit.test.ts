import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import { startLiveFor } from '../src/serve.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];

function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-audit-${crypto.randomUUID().slice(0, 8)}`);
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

async function start(): Promise<{ live: Live; registry: Registry }> {
  const registry = new Registry(copySample());
  const live = await startLiveFor(registry, SOURCE_LIVE, {});
  lives.push(live);
  return { live, registry };
}

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

interface Msg {
  type?: string;
  key?: string;
  version?: number;
  message?: string;
}

function connect(live: Live): { socket: WebSocket; messages: Msg[]; open: Promise<void> } {
  const socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`);
  const messages: Msg[] = [];
  socket.on('message', data => messages.push(JSON.parse(data.toString()) as Msg));
  socket.on('error', () => undefined);
  const open = new Promise<void>((resolve, reject) => {
    socket.once('open', () => resolve());
    socket.once('error', reject);
  });
  return { socket, messages, open };
}

async function until(check: () => boolean, what: string): Promise<void> {
  const end = Date.now() + 20_000;
  while (!check()) {
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await Bun.sleep(10);
  }
}

const PAGE = { name: 'probe-page', kind: 'composition', level: 'page', purpose: 'x', route: '/probe', composition: [] } as never;

describe('reads after a change', () => {
  test('state right after an accepted register already has the new value', async () => {
    const { live, registry } = await start();
    const first = await live.state('stylesheet');
    expect(first?.value).not.toContain('#123456');
    const answer = registry.register({ brands: { a: { '--color-action': '#123456' } } });
    expect(answer.accepted).toBe(true);
    const next = await live.state('stylesheet');
    expect(next?.value).toContain('#123456');
    expect(next?.version).toBe((first?.version ?? 0) + 1);
  });
});

describe('a page that is removed and added again', () => {
  test('keeps counting up, and subscribers are told it is gone', async () => {
    const { live, registry } = await start();
    const key = 'page:probe-page:en';
    expect(registry.register({ cards: [PAGE] }).accepted).toBe(true);
    const first = await live.state(key);
    expect(first?.version).toBe(1);
    const client = connect(live);
    await client.open;
    client.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [key] }));
    await until(() => client.messages.some(message => message.type === 'state' && message.key === key), 'the first value');

    expect(registry.register({ removeCards: ['probe-page'] }).accepted).toBe(true);
    await live.state('stylesheet');
    await until(() => client.messages.some(message => message.type === 'error' && message.key === key), 'the gone message');
    expect(client.messages.find(message => message.type === 'error' && message.key === key)?.message).toContain('gone');
    expect(await live.state(key)).toBeUndefined();

    expect(registry.register({ cards: [PAGE] }).accepted).toBe(true);
    const again = await live.state(key);
    expect(again?.version).toBeGreaterThan(first?.version ?? 0);
    client.socket.close();
  });
});

describe('a subscriber that closes early', () => {
  test('is not kept', async () => {
    const { live } = await start();
    const key = 'page:pricing-page:en';
    const client = connect(live);
    await client.open;
    client.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: [key] }));
    client.socket.close();
    await live.state('definition');
    await Bun.sleep(300);
    expect(live.watching(key)).toBe(0);
  });
});
