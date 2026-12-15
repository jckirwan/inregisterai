import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live, StateValue } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import { startLiveFor } from '../src/serve.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];

/** A copy of the sample inside the repository (the git-ignored `generated/`), with the code paths of its cards rewritten to still reach the product. */
function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-state-${crypto.randomUUID().slice(0, 8)}`);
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

async function start(hosted: boolean): Promise<{ live: Live; registry: Registry }> {
  const registry = new Registry(copySample());
  const live = await startLiveFor(registry, SOURCE_LIVE, hosted ? { public: { hosts: ['demo.example'] } } : {});
  lives.push(live);
  return { live, registry };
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

function get(live: Live, path: string, host?: string, method = 'GET'): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: live.port, path, method, headers: host === undefined ? {} : { host } }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end();
  });
}

interface Msg {
  type?: string;
  key?: string;
  version?: number;
  value?: string;
}

class Client {
  readonly messages: Msg[] = [];
  readonly socket: WebSocket;
  constructor(live: Live) {
    this.socket = new WebSocket(`ws://127.0.0.1:${live.port}/live`);
    this.socket.on('message', data => this.messages.push(JSON.parse(data.toString()) as Msg));
    this.socket.on('error', () => undefined);
  }
  open(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket.once('open', () => resolve());
      this.socket.once('error', reject);
    });
  }
  subscribe(...keys: string[]): void {
    this.socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys }));
  }
  states(key: string): Msg[] {
    return this.messages.filter(message => message.type === 'state' && message.key === key);
  }
  async until(check: () => boolean, what: string): Promise<void> {
    const end = Date.now() + 20_000;
    while (!check()) {
      if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
      await Bun.sleep(10);
    }
  }
  /** Waits for the first message of each key, and a moment more. */
  async settle(...keys: string[]): Promise<void> {
    await this.until(() => keys.every(key => this.states(key).length > 0), 'every key');
    await Bun.sleep(150);
  }
}

const quiet = (): Promise<void> => Bun.sleep(500);
const heading = (words: string): unknown => ({ heading: { rank: 2, text: words } });
const PAGE_EDIT = { edits: [{ card: 'pricing-page', at: '0', append: heading('#signup.name') }] };
const NEW_WORDS = { words: { en: { 'probe.unused': 'x' }, es: { 'probe.unused': 'x' }, fr: { 'probe.unused': 'x' } } };
const BRAND = { brands: { a: { '--color-action': '#123456' } } };

describe('state keys brands and definition', () => {
  let live: Live;
  beforeAll(async () => {
    ({ live } = await start(false));
  });

  test('/state/brands is the brand settings alone', async () => {
    const reply = await get(live, '/state/brands');
    expect(reply.status).toBe(200);
    const state = JSON.parse(reply.body) as StateValue;
    expect(state).toMatchObject({ key: 'brands', version: 1 });
    expect(state.value).toContain('[data-brand="a"]');
    expect(state.value).toContain('[data-brand="b"]');
    expect(state.value).not.toContain('.ir\\:bg-ir-surface');
    const sheet = JSON.parse((await get(live, '/state/stylesheet')).body) as StateValue;
    expect(sheet.value).toContain('.ir\\:bg-ir-surface');
    expect(sheet.value).toContain(state.value);
    expect(state.value.length).toBeLessThan(sheet.value.length);
  });

  test('/state/definition is JSON of the definition with no file fields', async () => {
    const reply = await get(live, '/state/definition');
    expect(reply.status).toBe(200);
    const state = JSON.parse(reply.body) as StateValue;
    expect(state.key).toBe('definition');
    const definition = JSON.parse(state.value) as Record<string, unknown>;
    for (const key of ['manifest', 'entries', 'words', 'contract']) expect(definition).toHaveProperty([key]);
    const entries = definition['entries'] as Record<string, Record<string, unknown>>;
    expect(Object.keys(entries)).toContain('pricing-page');
    for (const card of Object.values(entries)) expect(card).not.toHaveProperty(['file']);
    expect(definition['manifest']).toMatchObject({ defaultLanguage: 'en' });
  });

  test('/state/plan is the plan: who owns each name, who is always active, what each page activates', async () => {
    const reply = await get(live, '/state/plan');
    expect(reply.status).toBe(200);
    const state = JSON.parse(reply.body) as StateValue;
    expect(state).toMatchObject({ key: 'plan', version: 1 });
    const plan = JSON.parse(state.value) as { owners: Record<string, unknown>; names: Record<string, string>; always: string[]; pages: Record<string, { activates: string[] }> };
    expect(plan.always).toContain('session');
    expect(plan.names['session.choosePlan']).toBe('session');
    expect(plan.pages['team-page']?.activates).toContain('team');
    expect(Object.keys(plan.owners)).toContain('team');
  });

  test('the new keys are not mistaken for pages: a bad page key is still 404', async () => {
    expect((await get(live, '/state/definitions')).status).toBe(404);
    expect((await get(live, '/state/brand')).status).toBe(404);
  });
});

describe('subscribing to brands and definition', () => {
  let live: Live;
  let registry: Registry;
  beforeAll(async () => {
    ({ live, registry } = await start(false));
  });

  test('definition changes with a page edit and with new words, and not with a brand-only change; brands the reverse', async () => {
    const client = new Client(live);
    await client.open();
    client.subscribe('definition', 'brands');
    await client.settle('definition', 'brands');
    const definitions = (): number => client.states('definition').length;
    const brands = (): number => client.states('brands').length;
    const [d0, b0] = [definitions(), brands()];
    const startDefinition = client.states('definition').at(-1)?.version as number;
    const startBrands = client.states('brands').at(-1)?.version as number;

    // A page edit: definition changes, brands do not.
    expect(registry.register(PAGE_EDIT).accepted).toBe(true);
    await client.until(() => definitions() > d0, 'the definition after a page edit');
    await quiet();
    expect(definitions()).toBe(d0 + 1);
    expect(brands()).toBe(b0);
    expect(client.states('definition').at(-1)?.version).toBe(startDefinition + 1);
    expect(JSON.parse(client.states('definition').at(-1)?.value ?? '{}')).toHaveProperty(['entries', 'pricing-page']);

    // New words: definition changes.
    expect(registry.register(NEW_WORDS).accepted).toBe(true);
    await client.until(() => definitions() > d0 + 1, 'the definition after new words');
    await quiet();
    expect(definitions()).toBe(d0 + 2);
    expect(brands()).toBe(b0);
    expect(client.states('definition').at(-1)?.value).toContain('probe.unused');

    // A brand-only change: brands change, definition does not.
    expect(registry.register(BRAND).accepted).toBe(true);
    await client.until(() => brands() > b0, 'the brands after a brand change');
    await quiet();
    expect(brands()).toBe(b0 + 1);
    expect(definitions()).toBe(d0 + 2);
    expect(client.states('brands').at(-1)?.version).toBe(startBrands + 1);
    expect(client.states('brands').at(-1)?.value).toContain('#123456');
    client.socket.close();
  });

  test('a refused change moves neither', async () => {
    const client = new Client(live);
    await client.open();
    client.subscribe('definition', 'brands');
    await client.settle('definition', 'brands');
    const count = client.messages.length;
    expect(registry.register({ edits: [{ card: 'pricing-page', at: '9.9', remove: true }] }).accepted).toBe(false);
    await quiet();
    expect(client.messages.length).toBe(count);
    client.socket.close();
  });
});

describe('access-control-allow-origin', () => {
  test('hosted: every GET answer carries it, 404s and errors included', async () => {
    const { live } = await start(true);
    for (const path of ['/', '/pages/pricing-page', '/stylesheet.css', '/state/stylesheet', '/state/brands', '/state/definition', '/state/nope', '/pages/nope', '/nothing/here']) {
      const reply = await get(live, path, 'demo.example');
      expect([200, 404]).toContain(reply.status);
      expect(reply.headers['access-control-allow-origin']).toBe('*');
    }
    expect((await get(live, '/state/stylesheet', 'demo.example', 'HEAD')).headers['access-control-allow-origin']).toBe('*');
  });

  test('local: none does', async () => {
    const { live } = await start(false);
    for (const path of ['/', '/pages/pricing-page', '/stylesheet.css', '/state/stylesheet', '/state/brands', '/state/definition', '/state/nope', '/nothing/here']) {
      const reply = await get(live, path);
      expect(reply.headers['access-control-allow-origin']).toBeUndefined();
    }
  });
});
