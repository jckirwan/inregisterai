import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { SOURCE_LIVE } from '../src/cli.ts';
import { PageDrawer } from '../src/drawer.ts';
import type { Live, StateValue } from '../src/live.ts';
import { webBundle } from '../../generate/src/web.ts';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';
import { parseServeArgs, startLiveFor } from '../src/serve.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];

/** A copy of the sample inside the repository (the git-ignored `generated/`), with the code paths of its cards rewritten to still reach the product. */
function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-live-${crypto.randomUUID().slice(0, 8)}`);
  made.push(tmp);
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  // The copy is two folders deeper than the sample.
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

async function start(): Promise<{ registry: Registry; live: Live; root: string }> {
  const root = copySample();
  const registry = new Registry(root);
  const live = await startLiveFor(registry, SOURCE_LIVE, {});
  lives.push(live);
  return { registry, live, root };
}

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

interface Msg {
  v?: number;
  type?: string;
  key?: string;
  version?: number;
  value?: string;
  message?: string;
}

/** A web socket client that keeps every message it is sent. */
class Client {
  readonly messages: Msg[] = [];
  closed: { code: number } | undefined;
  readonly socket: WebSocket;
  constructor(url: string, headers: Record<string, string> = {}) {
    this.socket = new WebSocket(`${url.replace('http', 'ws')}/live`, { headers });
    this.socket.on('message', data => this.messages.push(JSON.parse(data.toString()) as Msg));
    this.socket.on('close', code => (this.closed = { code }));
    this.socket.on('error', () => undefined);
  }
  open(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket.once('open', () => resolve());
      this.socket.once('error', reject);
      this.socket.once('unexpected-response', () => reject(new Error('refused')));
    });
  }
  send(message: unknown): void {
    this.socket.send(typeof message === 'string' ? message : JSON.stringify(message));
  }
  subscribe(...keys: string[]): void {
    this.send({ v: 1, type: 'subscribe', keys });
  }
  states(key: string): Msg[] {
    return this.messages.filter(message => message.type === 'state' && message.key === key);
  }
  async until(check: () => boolean, what: string, ms = 20_000): Promise<void> {
    const end = Date.now() + ms;
    while (!check()) {
      if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
      await Bun.sleep(10);
    }
  }
  /** Waits until every key has been sent at least once, then a moment more, and says how many messages there are. */
  async settle(...keys: string[]): Promise<number> {
    await this.until(() => keys.every(key => this.states(key).length > 0), 'every key to be sent');
    await Bun.sleep(150);
    return this.messages.length;
  }
  async close(): Promise<void> {
    if (this.closed === undefined) {
      this.socket.close();
      await this.until(() => this.closed !== undefined, 'close');
    }
  }
}

/** Waits for a quiet period, to show that nothing more arrives. */
const quiet = (): Promise<void> => Bun.sleep(400);

interface Reply {
  status: number;
  type: string;
  body: string;
}

function raw(live: Live, path: string, options: { method?: string; headers?: Record<string, string>; body?: string } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: live.port, path, method: options.method ?? 'GET', headers: options.headers }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, type: String(response.headers['content-type'] ?? ''), body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

const get = (live: Live, path: string): Promise<Reply> => raw(live, path);
const json = (text: string): unknown => JSON.parse(text);

const PROBE = (text: string): Change => ({
  words: { en: { 'probe.live': text }, es: { 'probe.live': `${text} es` }, fr: { 'probe.live': `${text} fr` } },
  edits: [{ card: 'pricing-page', at: '0', append: { heading: { rank: 2, text: '#probe.live' } } }],
});

describe("a site's own helper (0084)", () => {
  const tone = { $bind: 'item.left', via: 'stock.tone', args: { few: { $bind: 'props.few' } } };
  const helper = (below: number) => ({
    purpose: 'The tone of a stock count.', value: 'integer', takes: { few: 'integer' }, returns: 'warning | success',
    steps: { short: { '@args.few': 'plus', by: below }, low: { '@value': 'compare', is: 'below', than: '@steps.short' }, tone: { '@steps.low': 'match', to: true, then: 'warning', else: 'success' } },
    gives: '@steps.tone', cases: [{ value: 0, args: { few: 5 }, gives: 'warning' }],
  });

  test('a page drawn by the service and a site following it both get a new one, and a changed one, with no redeploy', async () => {
    const { registry, live } = await start();
    const said = Object.fromEntries(registry.definition.manifest.languages.map(language => [language, { 'stock.warning': 'Running low', 'stock.success': 'In stock' }]));
    const list = { name: 'stock-list', level: 'block', kind: 'composition', purpose: 'How much is left of each thing.', props: { few: 'integer', rows: [{ key: 'string', left: 'integer' }] }, composition: [{ list: { children: [{ text: { tone, text: { $word: 'stock', select: tone }, each: '@props.rows as item', key: '@item.key' } }] } }] };
    const page = { name: 'stock-page', level: 'page', kind: 'composition', route: '/demo/stock', purpose: 'What is left.', content: { key: 'stock', shape: { title: 'string', items: [{ key: 'string', left: 'integer' }] } }, composition: [{ heading: { rank: 1, text: '@content.title' } }, { 'stock-list': { few: 5, rows: '@content.items' } }] };
    const content = { stock: Object.fromEntries(Object.keys(said).map(language => [language, { title: 'Stock', items: [{ key: 'a', left: 3 }, { key: 'b', left: 7 }] }])) };
    const client = new Client(live.url);
    await client.open();
    client.subscribe('definition');
    await client.settle('definition');
    const first = registry.register({ helpers: { 'stock.tone': helper(0) }, cards: [list, page], words: said, content } as unknown as Change);
    expect(first.problems.filter(problem => problem.severity === 'error')).toEqual([]);
    const lows = async (): Promise<number> => (await get(live, '/pages/stock-page')).body.split('>Running low<').length - 1;
    const sent = (): Record<string, unknown> => ((JSON.parse(client.states('definition').at(-1)?.value ?? '{}') as { helpers: Record<string, unknown> }).helpers['stock.tone'] ?? {}) as Record<string, unknown>;
    await client.until(() => sent()['steps'] !== undefined, 'the helper to reach the site');
    expect(await lows()).toBe(1);
    const second = registry.register({ helpers: { 'stock.tone': helper(4) } });
    expect(second.accepted).toBe(true);
    await client.until(() => JSON.stringify(sent()['steps']).includes('4'), 'the changed helper to reach the site');
    expect(await lows()).toBe(2);
    await client.close();
  });
});

describe('HTTP', () => {
  let live: Live;
  let root: string;
  beforeAll(async () => {
    ({ live, root } = await start());
  }, 60_000);

  test('GET / lists the pages as an HTML5 document', async () => {
    const reply = await get(live, '/');
    expect(reply.status).toBe(200);
    expect(reply.type).toContain('text/html');
    expect(reply.body.startsWith('<!doctype html>')).toBe(true);
    expect(reply.body).toContain('<html lang="en">');
    expect(reply.body).toContain('<h1>');
    for (const page of ['pricing-page', 'home-page', 'team-page']) expect(reply.body).toContain(`href="/pages/${page}"`);
  });

  test('GET /pages/pricing-page is a whole HTML5 page with the live script', async () => {
    const reply = await get(live, '/pages/pricing-page');
    expect(reply.status).toBe(200);
    expect(reply.body.startsWith('<!doctype html>')).toBe(true);
    expect(reply.body).toContain('<html lang="en"');
    expect(reply.body).toContain('data-brand="a"');
    expect(reply.body).toContain('<style id="ir-stylesheet">');
    expect(reply.body).toMatch(/<title>[^<]+<\/title>/);
    expect(reply.body.match(/<h1[\s>]/g)?.length).toBe(1);
    expect(reply.body).toContain('<script>');
    expect(reply.body).toContain("'/live'");
    expect(reply.body).toContain('Pick a plan');
  });

  test('a page that warms an owner carries a modulepreload for its code, and the registry serves that code', async () => {
    const reply = await get(live, '/pages/pricing-page');
    expect(reply.body).toContain('<link rel="modulepreload" href="/owners/signup.js">');
    // A page that warms nothing carries none.
    expect((await get(live, '/pages/home-page')).body).not.toContain('modulepreload');
    const code = await get(live, '/owners/signup.js');
    expect(code.status).toBe(200);
    expect(code.type).toContain('text/javascript');
    expect(code.body).toContain('export function activate');
    expect((await get(live, '/owners/team.js')).status).toBe(404);
    expect((await get(live, '/owners/..%2Fsecret.js')).status).toBe(404);
  });

  test('?live=0 leaves out the script', async () => {
    const reply = await get(live, '/pages/pricing-page?live=0');
    expect(reply.status).toBe(200);
    expect(reply.body).not.toContain('<script');
  });

  test('?lang=es sets the language and shows Spanish words', async () => {
    const es = JSON.parse(readFileSync(join(root, 'words', 'es.json'), 'utf8')) as Record<string, string>;
    const reply = await get(live, '/pages/home-page?lang=es');
    expect(reply.status).toBe(200);
    expect(reply.body).toContain('<html lang="es"');
    expect(es['signup.name']).toBeDefined();
    expect(reply.body).toContain(es['signup.name'] as string);
    expect(reply.body).not.toContain('Your name');
  });

  test('?region= serves a listed region, a page with none is written for the default one, and both follow a change (0156)', async () => {
    const { registry, live: own } = await start();
    const day = { name: 'day-page', level: 'page', kind: 'composition', route: '/demo/day', purpose: 'A day.', composition: [{ heading: { rank: 1, text: '#nav.home' } }, { 'date-time': { value: '2026-02-03' } }] };
    const first = registry.register({ regions: ['NZ', 'US'], cards: [day] } as unknown as Change);
    expect(first.problems.filter(problem => problem.severity === 'error')).toEqual([]);
    expect((await get(own, '/pages/day-page')).body).toContain('February 3, 2026');
    const reply = await get(own, '/pages/day-page?region=NZ');
    expect(reply.body).toContain('3 February 2026');
    expect(reply.body).toContain('page:day-page:en:NZ');
    expect((await get(own, '/pages/day-page?region=GB')).status).toBe(404);
    expect((await get(own, '/state/page:day-page:en:GB')).status).toBe(404);
    expect((await get(own, '/state/page:day-page:en:NZ:more')).status).toBe(404);
    const client = new Client(own.url);
    await client.open();
    client.subscribe('page:day-page:en');
    await client.settle('page:day-page:en');
    expect(registry.register({ defaultRegion: 'NZ' }).accepted).toBe(true);
    await client.until(() => client.states('page:day-page:en').at(-1)?.value?.includes('3 February 2026') === true, 'the page for the default region');
    expect((await get(own, '/pages/day-page?region=US')).body).toContain('February 3, 2026');
    await client.close();
  });

  test('a served page preloads its brand\'s fonts before the stylesheet', async () => {
    const state = JSON.parse((await get(live, '/state/definition')).body) as { value: string };
    const preload = (JSON.parse(state.value) as { fonts: { preload: Record<string, string[]> } }).fonts.preload;
    for (const brand of ['a', 'c']) {
      const reply = await get(live, `/pages/pricing-page?brand=${brand}`);
      const links = reply.body.match(/<link rel="preload"[^>]*>/g) ?? [];
      expect([...links]).toEqual((preload[brand] ?? []).map(url => `<link rel="preload" href="${url}" as="font" type="font/woff2" crossorigin>`));
      expect(links.length).toBeGreaterThan(0);
      expect(reply.body.indexOf(links[0] as string)).toBeLessThan(reply.body.indexOf('<style id="ir-stylesheet">'));
      expect(reply.body).not.toContain('rel="preconnect"');
    }
  });

  test('?brand=b sets data-brand', async () => {
    const reply = await get(live, '/pages/pricing-page?brand=b');
    expect(reply.status).toBe(200);
    expect(reply.body).toContain('data-brand="b"');
  });

  test('an unknown page, language or brand is 404 with a plain sentence', async () => {
    const page = await get(live, '/pages/no-such-page');
    expect(page.status).toBe(404);
    expect(page.type).toContain('text/plain');
    expect(page.body).toContain('There is no page called "no-such-page"');
    const language = await get(live, '/pages/pricing-page?lang=zz');
    expect(language.status).toBe(404);
    expect(language.body).toContain('"zz"');
    const brand = await get(live, '/pages/pricing-page?brand=zz');
    expect(brand.status).toBe(404);
    expect(brand.body).toContain('There is no brand called "zz"');
    expect(brand.body).toContain('a, b, c');
  });

  test('a block is not a page, and unknown paths are 404', async () => {
    expect((await get(live, '/pages/heading')).status).toBe(404);
    expect((await get(live, '/nothing/here')).status).toBe(404);
  });

  test('a markup-looking language or brand is not echoed raw', async () => {
    const reply = await get(live, `/pages/pricing-page?brand=${encodeURIComponent('"><script>x</script>')}`);
    expect(reply.status).toBe(404);
    // Plain text with nosniff, so a browser never reads it as markup.
    expect(reply.type).toContain('text/plain');
  });

  test('/stylesheet.css is CSS with a brand gate', async () => {
    const reply = await get(live, '/stylesheet.css');
    expect(reply.status).toBe(200);
    expect(reply.type).toContain('text/css');
    expect(reply.body).toContain('[data-brand="a"]');
    expect(reply.body).toContain('[data-brand="b"]');
  });

  test('/state/stylesheet is JSON with key, version and value', async () => {
    const reply = await get(live, '/state/stylesheet');
    expect(reply.status).toBe(200);
    expect(reply.type).toContain('application/json');
    const state = json(reply.body) as StateValue;
    expect(state.key).toBe('stylesheet');
    expect(state.version).toBe(1);
    expect(state.value).toContain('[data-brand="a"]');
  });

  test('/state/page:... gives the drawn page, and an unknown key is 404', async () => {
    const reply = await get(live, `/state/${encodeURIComponent('page:pricing-page:en')}`);
    expect(reply.status).toBe(200);
    expect((json(reply.body) as StateValue).value).toContain('Pick a plan');
    for (const key of ['nope', 'page:nope:en', 'page:pricing-page:zz', 'page:heading:en']) {
      const missing = await get(live, `/state/${encodeURIComponent(key)}`);
      expect(missing.status).toBe(404);
      expect(missing.body).toContain('There is no state with the key');
    }
  });

  test('HEAD works; POST, DELETE and PATCH are 405', async () => {
    expect((await raw(live, '/', { method: 'HEAD' })).status).toBe(200);
    for (const method of ['POST', 'DELETE', 'PATCH']) {
      const reply = await raw(live, '/', { method, body: '{}' });
      expect(reply.status).toBe(405);
    }
    expect((await raw(live, '/pages/pricing-page', { method: 'POST', body: '{}' })).status).toBe(405);
  });
});

describe('security', () => {
  let live: Live;
  beforeAll(async () => {
    ({ live } = await start());
  }, 60_000);

  test('a request from another site is refused', async () => {
    const reply = await raw(live, '/', { headers: { origin: 'https://evil.example' } });
    expect(reply.status).toBe(403);
    expect((await raw(live, '/state/stylesheet', { headers: { origin: 'http://localhost.evil.example' } })).status).toBe(403);
    expect((await raw(live, '/', { method: 'PUT', headers: { origin: 'https://evil.example' }, body: '{}' })).status).toBe(403);
  });

  test('a local origin is welcome', async () => {
    expect((await raw(live, '/', { headers: { origin: `http://localhost:${live.port}` } })).status).toBe(200);
    expect((await raw(live, '/', { headers: { origin: `http://127.0.0.1:${live.port}` } })).status).toBe(200);
  });

  test('a request naming another host is refused (DNS rebinding)', async () => {
    expect((await raw(live, '/', { headers: { host: 'evil.example' } })).status).toBe(403);
    expect((await raw(live, '/', { headers: { host: `evil.example:${live.port}` } })).status).toBe(403);
    expect((await raw(live, '/', { headers: { host: `localhost.evil.example:${live.port}` } })).status).toBe(403);
    expect((await raw(live, '/', { headers: { host: `localhost:${live.port}` } })).status).toBe(200);
  });

  test('a web socket upgrade with a foreign origin is refused', async () => {
    const client = new Client(live.url, { Origin: 'https://evil.example' });
    await expect(client.open()).rejects.toThrow();
  });

  test('a web socket upgrade with a foreign host is refused', async () => {
    const client = new Client(live.url, { Host: 'evil.example' });
    await expect(client.open()).rejects.toThrow();
  });

  test('an upgrade on another path is refused', async () => {
    const socket = new WebSocket(`${live.url.replace('http', 'ws')}/other`);
    socket.on('error', () => undefined);
    await expect(new Promise<void>((resolve, reject) => { socket.once('open', () => resolve()); socket.once('error', reject); socket.once('unexpected-response', () => reject(new Error('refused'))); })).rejects.toThrow();
  });

  test('a local origin may connect', async () => {
    const client = new Client(live.url, { Origin: `http://localhost:${live.port}` });
    await client.open();
    await client.close();
  });
});

describe('web socket', () => {
  let registry: Registry;
  let live: Live;
  let root: string;
  beforeAll(async () => {
    ({ registry, live, root } = await start());
    // A page with nothing in it that moves, so a redraw is the same text every time.
    const answer = registry.register({ cards: [{ name: 'quiet-page', level: 'page', kind: 'composition', route: '/demo/quiet', purpose: 'A still page.', composition: [{ 'page-shell': [{ heading: { rank: 1, text: '#signup.name' } }] }] } as never] });
    if (!answer.accepted) throw new Error(JSON.stringify(answer.problems));
  }, 60_000);

  const connect = async (): Promise<Client> => {
    const client = new Client(live.url);
    await client.open();
    return client;
  };
  const PRICING = 'page:pricing-page:en';
  const TEAM = 'page:quiet-page:en';
  const FIELDS = 'page:team-page:en';
  const must = (value: Msg | undefined): Msg => {
    if (value === undefined) throw new Error('no message');
    return value;
  };

  test('subscribing gets a state message for each key, at version 1', async () => {
    const client = await connect();
    client.subscribe('stylesheet', PRICING);
    await client.settle('stylesheet', PRICING);
    for (const key of ['stylesheet', PRICING]) expect(must(client.states(key)[0])).toMatchObject({ v: 1, type: 'state', key, version: 1 });
    await client.close();
  });

  // The first subscriber to a key nobody has asked for is sent version 1 twice: once by the refresh that works the key
  // out (live.ts, `refresh`, the loop over subscribers) and once by the subscribe handler's own `state(key).then(send)`.
  test('a first subscription gets exactly one state message per key', async () => {
    const client = await connect();
    client.subscribe('page:team-page:fr');
    await client.settle('page:team-page:fr');
    expect(client.messages.length).toBe(1);
    await client.close();
  });

  test('an accepted change to a page tells its subscribers, with a new version, and nobody else', async () => {
    const onPricing = await connect();
    const onTeam = await connect();
    const onSheet = await connect();
    onPricing.subscribe(PRICING);
    onTeam.subscribe(TEAM);
    onSheet.subscribe('stylesheet');
    const [pricing, team, sheet] = [await onPricing.settle(PRICING), await onTeam.settle(TEAM), await onSheet.settle('stylesheet')];
    const startVersion = must(onPricing.states(PRICING).at(-1)).version as number;
    const answer = registry.register(PROBE('Zebra crossing'));
    expect(answer.accepted).toBe(true);
    await onPricing.until(() => onPricing.messages.length > pricing, 'the new page');
    await quiet();
    expect(onPricing.messages.length).toBe(pricing + 1);
    const next = must(onPricing.messages.at(-1));
    expect(next.version).toBe(startVersion + 1);
    expect(next.value).toContain('Zebra crossing');
    expect(onTeam.messages.length).toBe(team);
    expect(onSheet.messages.length).toBe(sheet);
    expect((await live.state(PRICING))?.version).toBe(startVersion + 1);
    await Promise.all([onPricing.close(), onTeam.close(), onSheet.close()]);
  });

  test('a brand change tells the stylesheet subscriber and not the page subscriber', async () => {
    const onPricing = await connect();
    const onSheet = await connect();
    onPricing.subscribe(PRICING);
    onSheet.subscribe('stylesheet');
    const pricing = await onPricing.settle(PRICING);
    const sheet = await onSheet.settle('stylesheet');
    expect(readFileSync(join(root, 'brands', 'a.css'), 'utf8')).toContain('--color-action');
    const startVersion = must(onSheet.states('stylesheet').at(-1)).version as number;
    expect(registry.register({ brands: { a: { '--color-action': '#123456' } } }).accepted).toBe(true);
    await onSheet.until(() => onSheet.messages.length > sheet, 'the new stylesheet');
    await quiet();
    expect(onSheet.messages.length).toBe(sheet + 1);
    const next = must(onSheet.messages.at(-1));
    expect(next.version).toBe(startVersion + 1);
    expect(next.value).toContain('#123456');
    expect(onPricing.messages.length).toBe(pricing);
    await onPricing.close();
    await onSheet.close();
  });

  test('a refused change sends nothing', async () => {
    const client = await connect();
    client.subscribe('stylesheet', PRICING);
    const base = await client.settle('stylesheet', PRICING);
    const version = registry.version;
    expect(registry.register({ edits: [{ card: 'pricing-page', at: '9.9', remove: true }] }).accepted).toBe(false);
    expect(registry.register({ brands: { zzz: { '--x': '1' } } }).accepted).toBe(false);
    await quiet();
    expect(client.messages.length).toBe(base);
    expect(registry.version).toBe(version);
    await client.close();
  });

  test('a change that alters nothing visible sends nothing', async () => {
    const client = await connect();
    client.subscribe(TEAM);
    const base = await client.settle(TEAM);
    // A new word nobody uses changes no page.
    const said = { en: { 'probe.unused': 'x' }, es: { 'probe.unused': 'x' }, fr: { 'probe.unused': 'x' } };
    expect(registry.register({ words: said }).accepted).toBe(true);
    await quiet();
    expect(client.messages.length).toBe(base);
    await client.close();
  });

  // A page with a text field is drawn with an id from a counter that goes on rising ("ir-text-field-1", then "-2"), so every
  // redraw differs, and every accepted change, related or not, sends the page again with a new version.
  test('a change that alters nothing visible sends nothing to a page with a text field', async () => {
    const client = await connect();
    client.subscribe(FIELDS);
    const base = await client.settle(FIELDS);
    const said = { en: { 'probe.unused2': 'x' }, es: { 'probe.unused2': 'x' }, fr: { 'probe.unused2': 'x' } };
    expect(registry.register({ words: said }).accepted).toBe(true);
    await quiet();
    expect(client.messages.length).toBe(base);
    await client.close();
  });

  test('unsubscribe stops the messages for that key only', async () => {
    const client = await connect();
    client.subscribe('stylesheet', PRICING);
    const base = await client.settle('stylesheet', PRICING);
    client.send({ v: 1, type: 'unsubscribe', keys: [PRICING] });
    await quiet();
    expect(registry.register(PROBE('Giraffe')).accepted).toBe(true);
    expect(registry.register({ brands: { a: { '--color-action': '#654321' } } }).accepted).toBe(true);
    await client.until(() => client.messages.length > base, 'the stylesheet');
    await quiet();
    expect(client.messages.slice(base).every(message => message.key === 'stylesheet')).toBe(true);
    expect(client.messages.length).toBe(base + 1);
    await client.close();
  });

  test('a message with the wrong v gets an error message', async () => {
    const client = await connect();
    client.send({ v: 2, type: 'subscribe', keys: ['stylesheet'] });
    await client.until(() => client.messages.length >= 1, 'an error');
    expect(must(client.messages[0])).toMatchObject({ v: 1, type: 'error' });
    expect(must(client.messages[0]).message).toContain('version 1');
    await quiet();
    expect(client.messages.length).toBe(1);
    await client.close();
  });

  test('a message that is not understood gets an error message', async () => {
    const client = await connect();
    client.send({ v: 1, type: 'dance' });
    await client.until(() => client.messages.length >= 1, 'an error');
    expect(must(client.messages[0]).type).toBe('error');
    await client.close();
  });

  test('a message that is not JSON closes the socket with 4002', async () => {
    const client = await connect();
    client.send('this is not json');
    await client.until(() => client.closed !== undefined, 'a close');
    expect(client.closed?.code).toBe(4002);
  });

  test('a binary message closes the socket with 4002', async () => {
    const client = await connect();
    client.socket.send(Buffer.from([1, 2, 3]));
    await client.until(() => client.closed !== undefined, 'a close');
    expect(client.closed?.code).toBe(4002);
  });

  test('an unknown key gets an error message naming the key', async () => {
    const client = await connect();
    client.subscribe('page:nope:en');
    await client.until(() => client.messages.length >= 1, 'an error');
    const message = must(client.messages[0]);
    expect(message.type).toBe('error');
    expect(message.key).toBe('page:nope:en');
    expect(message.message).toContain('page:nope:en');
    await client.close();
  });

  test('more than 64 keys is an error', async () => {
    const client = await connect();
    const keys = Array.from({ length: 70 }, (_, index) => `page:nope-${index}:en`);
    client.subscribe(...keys);
    await client.until(() => client.messages.some(message => message.message?.includes('64 keys') === true), 'the limit');
    expect(client.closed).toBeUndefined();
    await client.close();
  });

  // live.ts sets `maxPayload: MAX_MESSAGE` (64 KiB) on the WebSocketServer. Under Bun a 70 KB message is accepted all the same.
  test('a message over 64 KiB closes the connection', async () => {
    const client = await connect();
    client.send(JSON.stringify({ v: 1, type: 'subscribe', keys: ['x'.repeat(70 * 1024)] }));
    await client.until(() => client.closed !== undefined, 'a close', 3000);
    expect(client.closed?.code).toBe(1009);
  });

  test('two changes registered back to back give one message per key, in order, with rising versions', async () => {
    const client = await connect();
    client.subscribe(PRICING, 'stylesheet');
    await client.settle(PRICING, 'stylesheet');
    const page = client.states(PRICING).length;
    const sheet = client.states('stylesheet').length;
    const pageVersion = must(client.states(PRICING).at(-1)).version as number;
    expect(registry.register(PROBE('Alpaca')).accepted).toBe(true);
    expect(registry.register({ brands: { a: { '--color-action': '#223344' } } }).accepted).toBe(true);
    await client.until(() => client.states(PRICING).length > page && client.states('stylesheet').length > sheet, 'both');
    await quiet();
    expect(client.states(PRICING).length).toBe(page + 1);
    expect(client.states('stylesheet').length).toBe(sheet + 1);
    expect(must(client.states(PRICING).at(-1)).version).toBe(pageVersion + 1);
    expect(must(client.states(PRICING).at(-1)).value).toContain('Alpaca');
    await client.close();
  });

  test('versions never go backwards for a subscriber across many quick changes', async () => {
    const client = await connect();
    client.subscribe(PRICING);
    await client.settle(PRICING);
    for (let index = 0; index < 6; index += 1) {
      const answer = registry.register({ words: { en: { 'probe.live': `Round ${index}` }, es: { 'probe.live': `Ronda ${index}` }, fr: { 'probe.live': `Tour ${index}` } } });
      expect(answer.accepted).toBe(true);
    }
    await client.until(() => client.states(PRICING).at(-1)?.value?.includes('Round 5') === true, 'the last round');
    await quiet();
    const versions = client.states(PRICING).map(message => message.version as number);
    for (let index = 1; index < versions.length; index += 1) expect(versions[index] as number).toBeGreaterThan(versions[index - 1] as number);
    expect(client.states(PRICING).at(-1)?.value).toContain('Round 5');
    await client.close();
  });

  // A key first asked for while a change is landing is drawn from the registry as it was, and the change's refresh does
  // not include it, because it is not in the table yet.
  test('a key first drawn while a change lands ends up current', async () => {
    const key = 'page:home-page:fr';
    const first = live.state(key);
    expect(registry.register({ edits: [{ card: 'home-page', at: '0', append: { heading: { rank: 2, text: '#probe.race' } } }], words: { en: { 'probe.race': 'Raced' }, es: { 'probe.race': 'Raced' }, fr: { 'probe.race': 'Raced' } } }).accepted).toBe(true);
    await first;
    await quiet();
    expect((await live.state(key))?.value).toContain('Raced');
  });

  // live.close() calls socket.close(1001, ...). Under Bun the client is told 1000 with the same reason, whichever client is used.
  test.failing('after live.close() a client sees a close with code 1001', async () => {
    const other = await start();
    const client = new Client(other.live.url);
    await client.open();
    client.subscribe('stylesheet');
    await client.settle('stylesheet');
    await other.live.close();
    await client.until(() => client.closed !== undefined, 'a close');
    expect(client.closed?.code).toBe(1001);
  });

  test('after live.close() a client is closed with the reason, and the port is free', async () => {
    const other = await start();
    const client = new Client(other.live.url);
    await client.open();
    await other.live.close();
    await client.until(() => client.closed !== undefined, 'a close');
    expect([1000, 1001]).toContain(client.closed?.code as number);
    await expect(get(other.live, '/')).rejects.toThrow();
  });
});

describe('handed-in content', () => {
  let registry: Registry;
  let live: Live;
  const KEY = 'page:handed-page:en';
  beforeAll(async () => {
    ({ registry, live } = await start());
    const answer = registry.register({
      cards: [
        {
          name: 'handed-page',
          level: 'page',
          kind: 'composition',
          route: '/demo/handed',
          purpose: 'A page whose content is handed in.',
          content: { key: 'handed', handedIn: true, shape: { title: 'string' } },
          composition: [{ 'page-shell': [{ heading: { rank: 1, text: '@content.title' } }] }],
        } as never,
      ],
    });
    if (!answer.accepted) throw new Error(JSON.stringify(answer.problems));
  }, 60_000);

  test('setContent changes the drawn page and tells a subscriber', async () => {
    const client = new Client(live.url);
    await client.open();
    client.subscribe(KEY);
    await client.settle(KEY);
    await live.setContent('handed-page', { title: 'Handed Title One' });
    await client.until(() => client.states(KEY).some(message => message.value?.includes('Handed Title One') === true), 'the update');
    expect(client.states(KEY).at(-1)?.version).toBe(2);
    expect((await get(live, '/pages/handed-page')).body).toContain('Handed Title One');
    await client.close();
  });

  test('PUT /content/<page> does the same', async () => {
    const client = new Client(live.url);
    await client.open();
    client.subscribe(KEY);
    await client.settle(KEY);
    const reply = await raw(live, '/content/handed-page', { method: 'PUT', body: JSON.stringify({ title: 'Put Title Two' }) });
    expect(reply.status).toBe(200);
    await client.until(() => client.states(KEY).some(message => message.value?.includes('Put Title Two') === true), 'the update');
    expect((await get(live, '/pages/handed-page')).body).toContain('Put Title Two');
    await client.close();
  });

  test('bad JSON is 400, an unknown page is 404, a foreign origin is 403', async () => {
    expect((await raw(live, '/content/handed-page', { method: 'PUT', body: '{nope' })).status).toBe(400);
    expect((await raw(live, '/content/no-such-page', { method: 'PUT', body: '{}' })).status).toBe(404);
    expect((await raw(live, '/content/handed-page', { method: 'PUT', body: '{}', headers: { origin: 'https://evil.example' } })).status).toBe(403);
  });

  test('content in a page that does not take it is simply kept in memory', async () => {
    await live.setContent('pricing-page', { title: 'Kept', intro: 'Also kept' });
    expect((await get(live, '/pages/pricing-page')).status).toBe(200);
  });
});

describe('parseServeArgs', () => {
  test('defaults', () => {
    expect(parseServeArgs([])).toEqual({ definitionDir: 'definition' });
  });
  test('a folder, --out and --port', () => {
    expect(parseServeArgs(['mine', '--out', 'gen', '--port', '4321'])).toEqual({ definitionDir: 'mine', outDir: 'gen', port: 4321 });
    expect(parseServeArgs(['--port', '0'])).toEqual({ definitionDir: 'definition', port: 0 });
  });
  test('a bad port, a missing value and an unknown option throw', () => {
    expect(() => parseServeArgs(['--port', 'abc'])).toThrow(/--port needs a number/);
    expect(() => parseServeArgs(['--port', '70000'])).toThrow(/--port needs a number/);
    expect(() => parseServeArgs(['--port', '-1'])).toThrow(/--port needs a number/);
    expect(() => parseServeArgs(['--port', '1.5'])).toThrow(/--port needs a number/);
    expect(() => parseServeArgs(['--port'])).toThrow(/--port needs a number/);
    expect(() => parseServeArgs(['--out'])).toThrow(/--out needs a folder/);
    expect(() => parseServeArgs(['--wat'])).toThrow(/Unknown option --wat/);
  });
});

describe('PageDrawer', () => {
  let registry: Registry;
  const drawers: PageDrawer[] = [];
  beforeAll(() => {
    registry = new Registry(copySample());
  });
  afterAll(() => {
    for (const drawer of drawers) drawer.close();
  });
  const fresh = (): PageDrawer => {
    const drawer = new PageDrawer(SOURCE_LIVE.drawerFile, SOURCE_LIVE.drawerArgs?.(registry, undefined) ?? []);
    drawers.push(drawer);
    return drawer;
  };

  const options = (page: string): Record<string, unknown> => {
    const definition = registry.definition;
    const entries = Object.fromEntries(Object.entries(definition.entries).map(([name, { file: _file, ...card }]) => [name, card]));
    const { calls, actions, state } = definition.contract;
    return { definition: { manifest: definition.manifest, entries, words: definition.words, content: definition.content, contract: { calls, actions, state }, helpers: definition.helpers }, page, language: 'en' };
  };

  test('draws a page', async () => {
    expect(await fresh().draw(options('home-page'))).toContain('Your name');
  });

  // The old process's exit event arrives after the new process has started, and clears the new process's record.
  // drawer.ts, in the child's 'exit' handler (`this.#child = undefined; this.#ready = undefined`).
  test('a draw straight after close() starts the process again and works', async () => {
    const drawer = fresh();
    await drawer.draw(options('home-page'));
    drawer.close();
    expect(await drawer.draw(options('home-page'))).toContain('Your name');
  }, 40_000);

  test('a draw some time after close() works', async () => {
    const drawer = fresh();
    await drawer.draw(options('home-page'));
    drawer.close();
    await Bun.sleep(500);
    expect(await drawer.draw(options('home-page'))).toContain('Your name');
  });

  test('a drawing error rejects with a message and later draws still work', async () => {
    const drawer = fresh();
    await expect(drawer.draw(options('no-such-page'))).rejects.toThrow(/\S/);
    expect(await drawer.draw(options('home-page'))).toContain('Your name');
  });

  test('several draws at once each get their own answer', async () => {
    const drawer = fresh();
    const [home, team] = await Promise.all([drawer.draw(options('home-page')), drawer.draw(options('team-page'))]);
    expect(home).toContain('Your name');
    // Drawn with no data, the team page shows its busy part where the list waits for its call (0046).
    expect(home).not.toContain('Loading the team');
    expect(team).toContain('Loading the team');
  });
});

describe('the live definition and its icons', () => {
  test('the live `definition` key is the build bundle, icons and all, and the stylesheet shows each brand its set', async () => {
    const { live, registry } = await start();
    const bundle = JSON.parse((await live.state('definition'))?.value ?? '{}') as { icons?: { brands: Record<string, string>; sets: Record<string, { icons: Record<string, unknown> }> } };
    expect(bundle.icons?.brands['b']).toBe('material');
    expect(Object.keys(bundle.icons?.sets['lucide']?.icons ?? {})).toContain('x');
    expect(JSON.stringify(bundle)).toBe(JSON.stringify(webBundle(registry.definition)));
    expect((await live.state('stylesheet'))?.value).toContain('--ir-show-material: inline-flex');
  });

  test('a page the registry draws on its server has its icons drawn, in every set a brand may show', async () => {
    const { live } = await start();
    const reply = await get(live, '/pages/atoms-page');
    expect(reply.status).toBe(200);
    expect(reply.body).toContain('data-ir-icon=');
    expect(reply.body).toContain('<path');
    expect(reply.body).toContain('ir-set-lucide');
    expect(reply.body).toContain('ir-set-material');
  });
});
