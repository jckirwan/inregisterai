/** The registry never sends out what fails the check: handed-in content, files changed outside it, and a restore (issue 384, record 0126). */
import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { WebSocket } from 'ws';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import type { RegistryEvent } from '../src/registry.ts';
import { startLiveFor } from '../src/serve.ts';
import { MemoryStore, restore } from '../src/store.ts';

setDefaultTimeout(90_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];

/** A copy of the sample inside the git-ignored `generated/`. */
function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-never-${crypto.randomUUID().slice(0, 8)}`);
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  // The copy sits two folders deeper, so the paths its cards reach the product's code by are two steps longer.
  for (const folder of ['definition', 'registered']) {
    for (const file of readdirSync(join(tmp, folder), { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.json') || name.endsWith('.ts'))) {
      const path = join(tmp, folder, file);
      const text = readFileSync(path, 'utf8');
      if (text.includes('../../packages/')) writeFileSync(path, text.replaceAll('../../packages/', '../../../../packages/'));
    }
  }
  return join(tmp, 'definition');
}

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const read = (root: string, path: string): string => readFileSync(join(root, path), 'utf8');
const put = (root: string, path: string, text: string): void => writeFileSync(join(root, path), text);

/** A page that uses a block there is none of: the check refuses it. */
const BROKEN = JSON.stringify({ name: 'broken-page', level: 'page', kind: 'composition', route: '/demo/broken', purpose: 'Probe.', composition: [{ 'no-such-block': {} }] });
const GOOD = JSON.stringify({ name: 'extra-page', level: 'page', kind: 'composition', route: '/demo/extra', purpose: 'Probe.', composition: [] });
const APPEND = { edits: [{ card: 'home-page', at: '0', append: { heading: { rank: 2, text: '#signup.name' } } }] };

function send(live: Live, path: string, options: { method?: string; body?: string } = {}): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: live.port, path, method: options.method ?? 'GET' }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

describe('handed-in content', () => {
  let live: Live;
  let registry: Registry;
  const start = async (): Promise<void> => {
    registry = new Registry(copySample());
    const answer = registry.register({
      cards: [{ name: 'handed-page', level: 'page', kind: 'composition', route: '/demo/handed', purpose: 'A page whose content is handed in.', content: { key: 'handed', handedIn: true, shape: { title: 'string' } }, composition: [{ 'page-shell': [{ heading: { rank: 1, text: '@content.title' } }] }] } as never],
    });
    if (!answer.accepted) throw new Error(JSON.stringify(answer.problems));
    live = await startLiveFor(registry, SOURCE_LIVE, {});
    lives.push(live);
  };

  test('content of the wrong shape is refused with each problem and its fix, and no follower is sent it', async () => {
    await start();
    expect((await send(live, '/content/handed-page', { method: 'PUT', body: '{"title":"A good title"}' })).status).toBe(200);
    const socket = new WebSocket(`${live.url.replace('http', 'ws')}/live`);
    const heard: string[] = [];
    socket.on('message', data => heard.push(data.toString()));
    await new Promise(resolve => socket.once('open', resolve));
    socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: ['page:handed-page:en'] }));
    while (heard.length === 0) await Bun.sleep(10);

    const reply = await send(live, '/content/handed-page', { method: 'PUT', body: '{"heading":"Wrong shape"}' });
    expect(reply.status).toBe(422);
    const body = JSON.parse(reply.body) as { accepted: boolean; problems: { code: string; where: string; message: string; fix: string }[] };
    expect(body.accepted).toBe(false);
    expect(body.problems.map(problem => problem.code)).toEqual(['IR221']);
    expect(body.problems[0]?.message).toContain('title');
    expect(body.problems[0]?.where).toBe('/content/handed-page');
    expect(body.problems[0]?.fix).toContain('shape');
    await Bun.sleep(300);
    expect(heard).toHaveLength(1);
    expect((await send(live, '/pages/handed-page')).body).toContain('A good title');
    expect(await live.setContent('handed-page', { title: 5 })).not.toEqual([]);
    socket.close();
  });

  test('a page that keeps its content in files takes a preview of the same shape only, and writes nothing', async () => {
    await start();
    const before = read(registry.root, 'content/home.en.json');
    expect((await send(live, '/content/home-page', { method: 'PUT', body: '{"title":"Preview","intro":"Preview"}' })).status).toBe(200);
    expect((await send(live, '/content/home-page', { method: 'PUT', body: '{"title":"No intro"}' })).status).toBe(422);
    expect((await send(live, '/pages/home-page')).body).toContain('Preview');
    expect(read(registry.root, 'content/home.en.json')).toBe(before);
  });
});

describe('files changed outside a hosted registry', () => {
  const setup = (): { root: string; registry: Registry; events: RegistryEvent[]; lines: string[] } => {
    const root = copySample();
    const lines: string[] = [];
    const registry = new Registry(root, { strict: true, log: line => lines.push(line) });
    const events: RegistryEvent[] = [];
    registry.subscribe(event => events.push(event));
    return { root, registry, events, lines };
  };

  test('an edit that fails the check is not taken, and is taken once it passes', () => {
    const { root, registry, events, lines } = setup();
    put(root, 'pages/broken.json', BROKEN);
    expect(registry.get('broken-page')).toBeUndefined();
    expect(registry.version).toBe(1);
    expect(events).toEqual([]);
    expect(registry.held?.reason).toContain('no-such-block');
    expect(registry.problems.filter(problem => problem.severity === 'error')).toEqual([]);
    expect(lines.filter(line => line.includes('no-such-block'))).toHaveLength(1);

    put(root, 'pages/broken.json', GOOD.replace('extra-page', 'broken-page'));
    expect(registry.get('broken-page')).toBeDefined();
    expect(registry.held).toBeUndefined();
    expect(registry.version).toBe(2);
  });

  test('a file that cannot be read is not taken either', () => {
    const { root, registry } = setup();
    put(root, 'pages/home.json', '{ "name": "home-page", ');
    expect(registry.get('home-page')).toBeDefined();
    expect(registry.version).toBe(1);
    expect(registry.held?.reason).toBeDefined();
    expect(registry.held?.reason).not.toContain(root);
  });

  test('a change through the door does not bring the broken files with it', () => {
    const { root, registry, events } = setup();
    put(root, 'pages/broken.json', BROKEN);
    const home = read(root, 'pages/home.json');
    const answer = registry.register(APPEND);
    expect(answer.accepted).toBe(false);
    expect(answer.problems[0]?.message).toContain('no-such-block');
    expect(read(root, 'pages/home.json')).toBe(home);
    expect(registry.version).toBe(1);
    expect(registry.get('broken-page')).toBeUndefined();
    const file = registry.addAssetFile(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0h1v1H0z"/></svg>'));
    expect(file.accepted).toBe(false);
    expect(events).toEqual([]);
  });

  test('a registry on your own machine takes the edit and shows the problem, as before', () => {
    const root = copySample();
    const registry = new Registry(root);
    put(root, 'pages/broken.json', BROKEN);
    expect(registry.get('broken-page')).toBeDefined();
    expect(registry.version).toBe(2);
    expect(registry.problems.some(problem => problem.message.includes('no-such-block'))).toBe(true);
    expect(registry.held).toBeUndefined();
  });

  test('serve --public is the hosted one: /health says the edit was not taken', async () => {
    const root = copySample();
    const child = spawn(process.execPath, [join(ROOT, 'packages', 'service', 'src', 'cli.ts'), root, '--public', '--port', '0'], { cwd: ROOT, env: { PATH: process.env['PATH'] ?? '', HOME: process.env['HOME'] ?? '' } });
    let said = '';
    child.stderr.on('data', (chunk: Buffer) => (said += chunk.toString()));
    try {
      while (!/Hosted at .* on port \d+/.test(said)) {
        if (child.exitCode !== null) throw new Error(said);
        await Bun.sleep(50);
      }
      const port = Number(/on port (\d+)/.exec(said)?.[1]);
      const health = async (): Promise<{ status: number; body: { ok: boolean; version: number; held?: { reason: string; problems: number } } }> => {
        const reply = await send({ port } as Live, '/health');
        return { status: reply.status, body: JSON.parse(reply.body) as never };
      };
      expect((await health()).body.held).toBeUndefined();
      put(root, 'pages/broken.json', BROKEN);
      const after = await health();
      // What is served still passes, so a host does not restart the service onto the broken files.
      expect(after.status).toBe(200);
      expect(after.body).toMatchObject({ ok: true, version: 1 });
      expect(after.body.held?.reason).toContain('no-such-block');
      expect((await send({ port } as Live, '/pages/broken-page')).status).toBe(404);
    } finally {
      child.kill();
    }
  });
});

describe('a restore at start', () => {
  const sha = (text: string): string => createHash('sha256').update(text).digest('hex');
  const at = new Date().toISOString();

  test('a saved change that fails the check is held back, the rest is laid, and the store keeps it', async () => {
    const root = copySample();
    const home = read(root, 'pages/home.json');
    const bad = home.replace('"demo-shell"', '"no-such-block"');
    const store = new MemoryStore();
    await store.save([
      { path: 'pages/extra.json', content: GOOD, base: '', version: 2, at },
      { path: 'pages/home.json', content: bad, base: sha(home), version: 3, at },
      { path: 'pages/broken.json', content: BROKEN, base: '', version: 4, at },
    ]);
    const lines: string[] = [];
    const kept = await restore(root, store, line => lines.push(line));
    expect(kept.restored).toEqual(['pages/extra.json']);
    expect(read(root, 'pages/home.json')).toBe(home);
    expect(existsSync(join(root, 'pages/broken.json'))).toBe(false);
    expect(kept.held?.reason).toContain('no-such-block');
    expect((await store.load()).map(file => file.path).sort()).toEqual(['pages/broken.json', 'pages/extra.json', 'pages/home.json']);
    expect(lines.join('\n')).toContain('pages/home.json');
    const registry = new Registry(root, { strict: true, ...(kept.held === undefined ? {} : { held: kept.held }) });
    expect(registry.problems.filter(problem => problem.severity === 'error')).toEqual([]);
    expect(registry.held).toEqual(kept.held!);
  });

  test('a saved file that cannot be read is held back too', async () => {
    const root = copySample();
    const home = read(root, 'pages/home.json');
    const store = new MemoryStore();
    await store.save([{ path: 'pages/home.json', content: '{ half', base: sha(home), version: 2, at }]);
    const kept = await restore(root, store);
    expect(kept.restored).toEqual([]);
    expect(read(root, 'pages/home.json')).toBe(home);
    expect(kept.held?.reason).toBeDefined();
  });

  test('a saved change that passes is laid as before', async () => {
    const root = copySample();
    const store = new MemoryStore();
    await store.save([{ path: 'pages/extra.json', content: GOOD, base: '', version: 2, at }]);
    const kept = await restore(root, store);
    expect(kept.restored).toEqual(['pages/extra.json']);
    expect(kept.held).toBeUndefined();
  });
});
