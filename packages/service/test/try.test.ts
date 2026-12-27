import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import { startLiveFor, trialFromEnv } from '../src/serve.ts';
import type { TrialOptions } from '../src/trial.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];
const HOST = 'demo.example';

/** A copy of the sample inside the git-ignored `generated/`, with the code paths of its cards rewritten to still reach the product. */
function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-try-${crypto.randomUUID().slice(0, 8)}`);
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

const TRIAL: TrialOptions = { brand: 'a', settings: ['--palette-blue'] };

async function start(hosted = false, trial: TrialOptions | null = TRIAL): Promise<{ registry: Registry; live: Live; root: string }> {
  const root = copySample();
  const registry = new Registry(root);
  const live = await startLiveFor(registry, SOURCE_LIVE, { ...(trial === null ? {} : { trial }), ...(hosted ? { version: '0.5.0', behindProxy: true, public: { hosts: [HOST] } } : {}) });
  lives.push(live);
  return { registry, live, root };
}

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

function send(live: Live, path: string, options: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: live.port, path, method: options.method ?? 'GET', headers: options.headers }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

const tryColour = (live: Live, settings: unknown, headers: Record<string, string> = {}): Promise<Reply> =>
  send(live, '/try/brand', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ settings }) });

interface Msg {
  type?: string;
  key?: string;
  version?: number;
  value?: string;
}

/** A subscriber that keeps what it is sent. */
async function follow(live: Live, ...keys: string[]): Promise<{ messages: Msg[]; close(): void }> {
  const socket = new WebSocket(`${live.url.replace('http', 'ws')}/live`);
  const messages: Msg[] = [];
  socket.on('message', data => messages.push(JSON.parse(data.toString()) as Msg));
  await new Promise<void>((resolve, reject) => {
    socket.once('open', () => resolve());
    socket.once('error', reject);
  });
  socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys }));
  const end = Date.now() + 20_000;
  while (!keys.every(key => messages.some(message => message.key === key))) {
    if (Date.now() > end) throw new Error('Timed out waiting for the first values');
    await Bun.sleep(10);
  }
  return { messages, close: () => socket.close() };
}

const waitFor = async (check: () => boolean): Promise<void> => {
  const end = Date.now() + 20_000;
  while (!check()) {
    if (Date.now() > end) throw new Error('Timed out');
    await Bun.sleep(10);
  }
};
const lastSheet = (client: { messages: Msg[] }): Msg | undefined => client.messages.filter(message => message.key === 'stylesheet').at(-1);
const files = (folder: string): Record<string, string> =>
  Object.fromEntries(readdirSync(folder, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()).map(entry => [join(entry.parentPath, entry.name), readFileSync(join(entry.parentPath, entry.name), 'utf8')]));

const post = (live: Live, path: string, body: unknown): Promise<Reply> => send(live, path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

describe('a registry with nothing set', () => {
  test('answers 404 on every way to the trial, and on the stand-in backend too', async () => {
    const { live } = await start(false, null);
    for (const path of ['/try/brand', '/backend/try/brand']) {
      for (const method of ['POST', 'DELETE', 'OPTIONS', 'GET']) {
        const reply = await send(live, path, { method, ...(method === 'POST' ? { body: JSON.stringify({ settings: { '--palette-blue': '#1a7f37' } }) } : {}) });
        expect([path, method, reply.status]).toEqual([path, method, 404]);
      }
    }
  });

  test('a brand the definition does not have is nothing set', async () => {
    const { live } = await start(false, { brand: 'nope', settings: ['--palette-blue'] });
    expect((await tryColour(live, { '--palette-blue': '#1a7f37' })).status).toBe(404);
  });

  test('the two settings are read from the environment, and both are needed', () => {
    expect(trialFromEnv({})).toBeUndefined();
    expect(trialFromEnv({ INREGISTER_TRIAL_BRAND: 'a' })).toBeUndefined();
    expect(trialFromEnv({ INREGISTER_TRIAL_SETTINGS: '--palette-blue' })).toBeUndefined();
    expect(trialFromEnv({ INREGISTER_TRIAL_BRAND: ' a ', INREGISTER_TRIAL_SETTINGS: '--palette-blue, --color-action' })).toEqual({ brand: 'a', settings: ['--palette-blue', '--color-action'] });
    // A name that is not a setting never reaches a stylesheet.
    expect(trialFromEnv({ INREGISTER_TRIAL_BRAND: 'a', INREGISTER_TRIAL_SETTINGS: 'red}body{' })).toBeUndefined();
  });
});

describe('the trial of a brand colour', () => {
  test('the answer carries the colour, and no follower or later reader is sent it', async () => {
    const { live } = await start();
    const client = await follow(live, 'stylesheet', 'brands');
    const before = client.messages.length;
    const sheet = (await send(live, '/stylesheet.css')).body;
    const reply = await tryColour(live, { '--palette-blue': '#1a7f37' });
    expect(reply.status).toBe(200);
    const body = JSON.parse(reply.body) as { accepted: boolean; css: string };
    expect(body.accepted).toBe(true);
    expect(body.css).toContain('[data-brand="a"][data-brand]');
    // Brand a is the default here, so a page that names no brand takes it too.
    expect(body.css).toContain(':root:not([data-brand]):not([data-brand])');
    expect(body.css).toContain('--palette-blue: #1a7f37;');
    await Bun.sleep(300);
    expect(client.messages.length).toBe(before);
    expect((await send(live, '/stylesheet.css')).body).toBe(sheet);
    client.close();
  });

  test('a strong colour may be tried though a saved change would need the more contrast side to follow (IR545)', async () => {
    const { live, registry } = await start();
    const saved = registry.register({ brands: { a: { '--palette-blue': '#000a40' } } }, { dryRun: true });
    expect(saved.accepted).toBe(false);
    expect([...new Set(saved.problems.filter(problem => problem.severity === 'error').map(problem => problem.code))]).toEqual(['IR545']);
    const reply = await tryColour(live, { '--palette-blue': '#000a40' });
    expect(reply.status).toBe(200);
    expect((JSON.parse(reply.body) as { css: string }).css).toContain('--palette-blue: #000a40;');
  });

  test('a pale colour is refused by the real check, with its words, and nothing is pushed', async () => {
    const { live } = await start();
    const client = await follow(live, 'stylesheet', 'brands');
    const before = client.messages.length;
    const reply = await tryColour(live, { '--palette-blue': '#f0f4ff' });
    expect(reply.status).toBe(422);
    const body = JSON.parse(reply.body) as { accepted: boolean; message: string; problems: { code: string; message: string; fix: string }[] };
    expect(body.accepted).toBe(false);
    expect(JSON.parse(reply.body).css).toBe('');
    expect(body.problems.some(problem => problem.code === 'IR505')).toBe(true);
    expect(body.message).toContain('has a contrast of');
    expect(body.problems[0]?.fix).toContain('Pick a darker or lighter colour');
    await Bun.sleep(300);
    expect(client.messages.length).toBe(before);
    client.close();
  });

  test('through the stand-in backend a refusal is answered 200 with the same body, so a page can show it', async () => {
    const { live } = await start();
    const reply = await send(live, '/backend/try/brand', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ '--palette-blue': '#f0f4ff' }) });
    expect(reply.status).toBe(200);
    expect(JSON.parse(reply.body)).toMatchObject({ accepted: false });
    expect((JSON.parse(reply.body) as { message: string }).message).toContain('has a contrast of');
    const fine = await post(live, '/backend/try/brand', { '--palette-blue': '#1a7f37' });
    expect(JSON.parse(fine.body)).toMatchObject({ accepted: true, message: '' });
    expect((JSON.parse(fine.body) as { css: string }).css).toContain('#1a7f37');
  });

  test('a name that is not on the list and a value that is not a hex colour are refused', async () => {
    const { live } = await start();
    const client = await follow(live, 'stylesheet');
    const before = client.messages.length;
    const name = await tryColour(live, { '--color-text': '#000000' });
    expect(name.status).toBe(422);
    expect(JSON.parse(name.body).message).toContain('cannot be tried');
    for (const value of ['red', '#fff', 'url(x)', '#12345g', 5, null]) {
      const reply = await tryColour(live, { '--palette-blue': value });
      expect(reply.status).toBe(422);
      expect(JSON.parse(reply.body).message).toContain('#rrggbb');
    }
    expect((await send(live, '/try/brand', { method: 'POST', body: 'not json' })).status).toBe(400);
    // A body over the small cap is cut off: the connection is closed or the answer is 400. It is never accepted.
    const big = await send(live, '/try/brand', { method: 'POST', body: JSON.stringify({ settings: { '--palette-blue': '#1a7f37', pad: 'x'.repeat(5000) } }) }).catch(() => ({ status: 0 }));
    expect([0, 413]).toContain(big.status);
    await Bun.sleep(300);
    expect(client.messages.length).toBe(before);
    client.close();
  });

  test('a try writes no file and no registry listener hears of it', async () => {
    const { live, registry, root } = await start();
    const heard: unknown[] = [];
    registry.subscribe(event => heard.push(event));
    const before = files(root);
    const version = registry.version;
    expect((await tryColour(live, { '--palette-blue': '#1a7f37' })).status).toBe(200);
    expect((await tryColour(live, { '--palette-blue': '#f0f4ff' })).status).toBe(422);
    expect((await send(live, '/try/brand', { method: 'DELETE' })).status).toBe(200);
    expect(files(root)).toEqual(before);
    expect(heard).toEqual([]);
    expect(registry.version).toBe(version);
    expect(registry.definition.brands['a']?.['--palette-blue']).toBe('#2447F9');
  });

  test('DELETE answers with no CSS, so the asker takes the colour out again', async () => {
    const { live } = await start();
    const reply = await send(live, '/try/brand', { method: 'DELETE' });
    expect(reply.status).toBe(200);
    expect(JSON.parse(reply.body)).toEqual({ accepted: true, message: '', css: '' });
  });

  test('only the settings the owner named may be tried', async () => {
    const { live } = await start(false, { brand: 'a', settings: ['--color-action'] });
    const named = await tryColour(live, { '--palette-blue': '#1a7f37' });
    expect(named.status).toBe(422);
    expect(JSON.parse(named.body).problems[0].fix).toContain('--color-action');
  });

  test('more than 30 tries a minute from one client are answered 429', async () => {
    const { live } = await start();
    const statuses: number[] = [];
    for (let count = 0; count < 31; count += 1) statuses.push((await tryColour(live, { '--palette-blue': '#f0f4ff' })).status);
    expect(statuses.slice(0, 30).every(status => status === 422)).toBe(true);
    expect(statuses[30]).toBe(429);
  });

  test('hosted: addresses in one IPv6 /64 are one client', async () => {
    const { live } = await start(true);
    const from = (last: string): Record<string, string> => ({ host: HOST, 'x-forwarded-for': `2001:db8:1:2::${last}` });
    for (let index = 0; index < 30; index++) await tryColour(live, { '--palette-blue': '#1a7f37' }, from(index.toString(16)));
    expect((await tryColour(live, { '--palette-blue': '#1a7f37' }, from('ffff'))).status).toBe(429);
    expect((await tryColour(live, { '--palette-blue': '#1a7f37' }, { host: HOST, 'x-forwarded-for': '2001:db8:1:3::1' })).status).not.toBe(429);
  });

  test('hosted: no key is needed, behind a proxy the first x-forwarded-for address is the client, and the answer is open to any site', async () => {
    const { live } = await start(true);
    const one = { host: HOST, 'x-forwarded-for': '203.0.113.7, 10.0.0.1' };
    for (let count = 0; count < 30; count += 1) expect((await tryColour(live, { '--palette-blue': '#f0f4ff' }, one)).status).toBe(422);
    expect((await tryColour(live, { '--palette-blue': '#f0f4ff' }, one)).status).toBe(429);
    const other = await tryColour(live, { '--palette-blue': '#1a7f37' }, { host: HOST, 'x-forwarded-for': '203.0.113.8' });
    expect(other.status).toBe(200);
    expect(other.headers['access-control-allow-origin']).toBe('*');
    const preflight = await send(live, '/try/brand', { method: 'OPTIONS', headers: { host: HOST, origin: 'https://site.example', 'access-control-request-method': 'POST' } });
    expect(preflight.status).toBe(204);
    expect(String(preflight.headers['access-control-allow-methods'])).toContain('DELETE');
    expect((await send(live, '/try/brand', { method: 'GET', headers: { host: HOST } })).status).toBe(405);
    expect((await send(live, '/try/brand', { method: 'POST', headers: { host: 'evil.example' } })).status).toBe(403);
  });
});

describe('a change of brand values alone, which runs only the rules that read brands', () => {
  test('is answered as the same change with an empty part beside it, which runs them all', () => {
    const registry = new Registry(join(ROOT, 'definition'));
    for (const brands of [{ a: { '--palette-blue': '#1d4ed8' } }, { a: { '--palette-blue': '#fdf6b2' } }, { b: { '--color-text': 'var(--nowhere)' } }, { shared: { '--scroll-max': 'red' } }]) {
      const alone = registry.register({ brands }, { dryRun: true });
      expect(alone).toEqual(registry.register({ brands, words: {} }, { dryRun: true }));
      expect(alone.accepted).toBe('a' in brands && brands.a?.['--palette-blue'] === '#1d4ed8');
    }
  });
});
