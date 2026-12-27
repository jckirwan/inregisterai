import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { WebSocket } from 'ws';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { libraryFiles } from '../../release/src/library.ts';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { MemoryStore } from '../src/store.ts';
import { Projects, PROJECT_PREFIX, withoutPrefix } from '../src/projects.ts';
import { Registry } from '../src/registry.ts';
import { startLiveFor } from '../src/serve.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const HOST = 'demo.example';
const ADMIN = 'admin-key-123';
const made: string[] = [];
const lives: Live[] = [];
let mainLive: Live;
let store: MemoryStore;
let scratch = '';

interface Reply {
  status: number;
  body: string;
}

function send(path: string, options: { method?: string; key?: string; body?: string } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = { host: HOST, accept: 'application/json, text/event-stream', ...(options.key === undefined ? {} : { authorization: `Bearer ${options.key}` }), ...(options.body === undefined ? {} : { 'content-type': 'application/json' }) };
    const req = request({ host: '127.0.0.1', port: mainLive.port, path, method: options.method ?? 'GET', headers }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

/** A JSON-RPC call to a project's MCP door, and the text it answers. */
async function tool(name: string, key: string, tool: string, args: Record<string, unknown>): Promise<string> {
  const rpc = (id: number, method: string, params: unknown): string => JSON.stringify({ jsonrpc: '2.0', id, method, params });
  const headers = { key, body: rpc(1, 'tools/call', { name: tool, arguments: args }) };
  const answer = await send(`/p/${name}/mcp`, { method: 'POST', ...headers });
  return answer.body;
}

beforeAll(async () => {
  scratch = mkdtempSync(join(tmpdir(), 'inregister-projects-'));
  made.push(scratch);
  // The shared registry: a copy of the sample, as the hosted one is.
  cpSync(join(ROOT, 'definition'), join(scratch, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(scratch, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(scratch, 'recipes'), { recursive: true });
  for (const file of readdirSync(join(scratch, 'definition'), { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith('.json') || name.endsWith('.ts'))) {
    const path = join(scratch, 'definition', file);
    writeFileSync(path, readFileSync(path, 'utf8').replaceAll('../../packages/', `${ROOT}/packages/`));
  }
  const root = join(scratch, 'definition');
  // The release's library, written the way a release writes it.
  const library = join(scratch, 'library');
  for (const file of libraryFiles(loadDefinition(join(ROOT, 'definition')), '')) {
    const target = join(library, file.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, file.content);
  }
  store = new MemoryStore();
  const registry = new Registry(root);
  mainLive = await startLiveFor(registry, SOURCE_LIVE, {
    version: '0.7.0',
    public: { hosts: [HOST], writeKey: ADMIN },
    extend: async () => {
      const projects = await Projects.open({
        root: join(scratch, 'projects'),
        library: join(library, 'library'),
        brand: { id: 'a', name: 'Calm and corporate', css: readFileSync(join(root, 'brands', 'a.css'), 'utf8') },
        store,
        hosts: [HOST],
        max: 3,
        isAdmin: request => request.headers.authorization === `Bearer ${ADMIN}`,
        start: (projectRegistry, project) => startLiveFor(projectRegistry, SOURCE_LIVE, { attach: true, urlPrefix: `/p/${project.name}`, version: '0.7.0', public: { hosts: [HOST], writeKeyHash: project.keyHash } }),
      });
      return { before: (request, response) => projects.before(request, response), beforeUpgrade: (request, socket, head) => projects.beforeUpgrade(request, socket, head), close: () => projects.close() };
    },
  });
  lives.push(mainLive);
});

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const keys: Record<string, string> = {};

describe('projects', () => {
  test('making one needs the shared registry\'s write key, and shows the project key once', async () => {
    expect((await send('/projects', { method: 'POST', body: '{"name":"acme"}' })).status).toBe(401);
    expect((await send('/projects', { method: 'POST', key: 'wrong', body: '{"name":"acme"}' })).status).toBe(401);
    const made = await send('/projects', { method: 'POST', key: ADMIN, body: '{"name":"acme"}' });
    expect(made.status).toBe(201);
    const body = JSON.parse(made.body) as { key: string; url: string };
    expect(body.key.length).toBeGreaterThan(30);
    expect(body.url).toBe(`https://${HOST}/p/acme`);
    keys['acme'] = body.key;
    keys['bolt'] = (JSON.parse((await send('/projects', { method: 'POST', key: ADMIN, body: '{"name":"bolt"}' })).body) as { key: string }).key;
    expect(JSON.parse((await send('/projects', { key: ADMIN })).body)).toEqual({ projects: ['acme', 'bolt'] });
  });

  test('bad names, a taken name and too many are refused', async () => {
    for (const name of ['Acme', 'a', 'mcp', 'with space', '-x-']) expect((await send('/projects', { method: 'POST', key: ADMIN, body: JSON.stringify({ name }) })).status).toBe(422);
    expect((await send('/projects', { method: 'POST', key: ADMIN, body: '{"name":"acme"}' })).status).toBe(409);
    expect((await send('/projects', { method: 'POST', key: ADMIN, body: '{"name":"third"}' })).status).toBe(201);
    expect((await send('/projects', { method: 'POST', key: ADMIN, body: '{"name":"fourth"}' })).status).toBe(429);
  });

  test('the key is kept only as a hash', async () => {
    const saved = JSON.stringify([...(await store.load())]);
    expect(saved).not.toContain(keys['acme'] as string);
    expect(saved).toContain(`${PROJECT_PREFIX}acme/project.json`);
  });

  test('a project answers only to its own key, for reading as well', async () => {
    expect((await send('/p/acme/health')).status).toBe(401);
    expect((await send('/p/acme/health', { key: ADMIN })).status).toBe(401);
    expect((await send('/p/acme/health', { key: keys['bolt'] as string })).status).toBe(401);
    expect((await send('/p/nobody/health', { key: keys['acme'] as string })).status).toBe(401);
    const own = await send('/p/acme/health', { key: keys['acme'] as string });
    expect(own.status).toBe(200);
    expect(JSON.parse(own.body)).toMatchObject({ ok: true, release: '0.7.0' });
  });

  test('a project starts with the release\'s blocks and none of the shared registry\'s own', async () => {
    const found = await tool('acme', keys['acme'] as string, 'find', { query: 'wordmark' });
    expect(found).not.toContain('registered here');
    expect(found).not.toContain('band');
    const button = await tool('acme', keys['acme'] as string, 'find', { query: 'button' });
    expect(button).toContain('button');
  });

  test('a change to one project is not seen in another, and not in the shared registry', async () => {
    const change = { words: { en: { 'acme.hello': 'Hello from acme' } } };
    const written = await tool('acme', keys['acme'] as string, 'register', change);
    expect(written).toContain('Accepted');
    const mine = await send('/p/acme/state/stylesheet', { key: keys['acme'] as string });
    expect(mine.status).toBe(200);
    const acme = JSON.parse((await send('/p/acme/health', { key: keys['acme'] as string })).body) as { version: number };
    const bolt = JSON.parse((await send('/p/bolt/health', { key: keys['bolt'] as string })).body) as { version: number };
    const shared = JSON.parse((await send('/health')).body) as { version: number };
    expect(acme.version).toBe(2);
    expect(bolt.version).toBe(1);
    expect(shared.version).toBe(1);
    // The other project's key cannot write to this one.
    const refused = await tool('acme', keys['bolt'] as string, 'register', change);
    expect(refused).not.toContain('Accepted');
  });

  test('a change to one project writes only in that project, whatever its names are', async () => {
    const projects = join(scratch, 'projects');
    const held = (): string[] => readdirSync(scratch, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()).map(entry => `${join(entry.parentPath, entry.name)} ${readFileSync(join(entry.parentPath, entry.name), 'base64')}`).sort();
    const before = held();
    const card = (name: string) => ({ name, level: 'block', kind: 'composition', purpose: 'A line with room for more.', slots: ['line'], composition: [{ use: 'stack', slots: { items: [{ outlet: 'line' }] } }] });
    const other = '../../../bolt/definition/compositions/made';
    for (const change of [{ cards: [card(other)] }, { cards: [card('../uploads')] }, { content: { [other]: { en: {} } } }, { mocks: { [other]: {} } }, { calls: { [other]: { purpose: 'Made for a test.', backend: { method: 'GET', path: '/made' }, returns: {} } } }]) {
      const answer = await tool('acme', keys['acme'] as string, 'register', change);
      expect(answer).not.toContain('Accepted');
      expect(answer).not.toContain(projects);
    }
    expect(held()).toEqual(before);
    expect((await send('/p/acme/backend/made', { key: keys['acme'] as string })).status).toBe(404);
  });

  test('what a project registered is saved under its own prefix, and the shared registry never reads it', async () => {
    const files = await store.load();
    expect(files.some(file => file.path.startsWith(`${PROJECT_PREFIX}acme/files/`))).toBe(true);
    expect((await withoutPrefix(store, PROJECT_PREFIX).load()).length).toBe(0);
  });

  test('a new key stops the old one at once', async () => {
    const rotated = await send('/projects/bolt/key', { method: 'POST', key: ADMIN });
    expect(rotated.status).toBe(200);
    const fresh = (JSON.parse(rotated.body) as { key: string }).key;
    expect((await send('/p/bolt/health', { key: keys['bolt'] as string })).status).toBe(401);
    expect((await send('/p/bolt/health', { key: fresh })).status).toBe(200);
    expect((await send('/projects/nobody/key', { method: 'POST', key: ADMIN })).status).toBe(404);
  });

  test('after a restart the projects, their keys and their changes come back from the store', async () => {
    const seen: Registry[] = [];
    const again = await Projects.open({
      root: join(scratch, 'projects-again'),
      library: join(scratch, 'library', 'library'),
      brand: { id: 'a', name: 'Calm and corporate', css: readFileSync(join(scratch, 'definition', 'brands', 'a.css'), 'utf8') },
      store,
      hosts: [HOST],
      isAdmin: () => false,
      start: async (projectRegistry, project) => {
        seen.push(projectRegistry);
        return startLiveFor(projectRegistry, SOURCE_LIVE, { attach: true, urlPrefix: `/p/${project.name}`, public: { hosts: [HOST], writeKeyHash: project.keyHash } });
      },
    });
    try {
      expect(again.names).toEqual(['acme', 'bolt', 'third']);
      const acme = seen.find(registry => registry.root.includes('/acme/'));
      expect(acme?.definition.words['en']?.['acme.hello']).toBe('Hello from acme');
    } finally {
      await again.close();
    }
  });
});

/** Opens the live socket of a project with this address. Resolves with how it went. */
function connect(name: string, query: string): Promise<'open' | 'refused'> {
  return new Promise(resolve => {
    const socket = new WebSocket(`ws://127.0.0.1:${mainLive.port}/p/${name}/live${query}`, { headers: { host: HOST } });
    socket.on('open', () => {
      socket.close();
      resolve('open');
    });
    socket.on('error', () => resolve('refused'));
    socket.on('unexpected-response', () => resolve('refused'));
  });
}

describe('the live socket of a project', () => {
  test('takes a short, single-use ticket, never the key', async () => {
    const key = keys['acme'] as string;
    expect((await send('/p/acme/live-ticket', { method: 'POST' })).status).toBe(401);
    expect(await connect('acme', `?access_token=${key}`)).toBe('refused');
    expect(await connect('acme', `?ticket=${key}`)).toBe('refused');
    const made = await send('/p/acme/live-ticket', { method: 'POST', key });
    expect(made.status).toBe(200);
    const { ticket, expiresIn } = JSON.parse(made.body) as { ticket: string; expiresIn: number };
    expect(expiresIn).toBeLessThanOrEqual(30);
    expect(ticket).not.toContain(key);
    expect(await connect('acme', `?ticket=${ticket}`)).toBe('open');
    expect(await connect('acme', `?ticket=${ticket}`)).toBe('refused');
  });

  test('a ticket belongs to its own project', async () => {
    const ticket = (JSON.parse((await send('/p/acme/live-ticket', { method: 'POST', key: keys['acme'] as string })).body) as { ticket: string }).ticket;
    expect(await connect('third', `?ticket=${ticket}`)).toBe('refused');
  });

  test("one project's codes do not push out another's", async () => {
    const bolt = (JSON.parse((await send('/projects/bolt/key', { method: 'POST', key: ADMIN })).body) as { key: string }).key;
    const ask = async (name: string): Promise<string> => {
      const made = await send(`/p/${name}/live-ticket`, { method: 'POST', key: name === 'bolt' ? bolt : (keys[name] as string) });
      expect(made.status).toBe(200);
      return (JSON.parse(made.body) as { ticket: string }).ticket;
    };
    const mine = await ask('acme');
    for (let index = 0; index < 1005; index++) await ask('bolt');
    expect(await connect('acme', `?ticket=${mine}`)).toBe('open');
  });

  test('a ticket runs out', async () => {
    const real = Date.now;
    const ticket = (JSON.parse((await send('/p/acme/live-ticket', { method: 'POST', key: keys['acme'] as string })).body) as { ticket: string }).ticket;
    Date.now = () => real() + 31_000;
    try {
      expect(await connect('acme', `?ticket=${ticket}`)).toBe('refused');
    } finally {
      Date.now = real;
    }
  });
});

describe('the care a hosted registry takes with projects', () => {
  /** Projects over a fresh store, starting each project's registry and handing it back. */
  async function fresh(extra: Record<string, unknown> = {}, saved: MemoryStore = new MemoryStore()): Promise<{ projects: Projects; registries: Map<string, Registry>; root: string }> {
    const registries = new Map<string, Registry>();
    const root = mkdtempSync(join(tmpdir(), 'inregister-projects-care-'));
    made.push(root);
    const projects = await Projects.open({
      root,
      library: join(scratch, 'library', 'library'),
      brand: { id: 'a', name: 'Calm and corporate', css: readFileSync(join(scratch, 'definition', 'brands', 'a.css'), 'utf8') },
      store: saved,
      hosts: [HOST],
      isAdmin: () => false,
      start: async (registry, project) => {
        registries.set(project.name, registry);
        return startLiveFor(registry, SOURCE_LIVE, { attach: true, urlPrefix: `/p/${project.name}`, public: { hosts: [HOST], writeKeyHash: project.keyHash } });
      },
      ...extra,
    });
    lives.push({ close: () => projects.close() } as unknown as Live);
    return { projects, registries, root };
  }

  test('a project that is full refuses a write with a clear message and keeps the version', async () => {
    const { projects, registries } = await fresh({ maxBytes: 1 });
    await projects.create('tiny');
    const registry = registries.get('tiny') as Registry;
    const before = registry.version;
    const answer = registry.register({ words: { en: { 'x.y': 'Hello' } } });
    expect(answer.accepted).toBe(false);
    expect(answer.problems[0]?.message).toContain('is full');
    expect(registry.version).toBe(before);
  });

  test('too many files are refused the same way', async () => {
    const { projects, registries } = await fresh({ maxFiles: 3 });
    await projects.create('few');
    const registry = registries.get('few') as Registry;
    const answer = registry.register({ cards: [{ name: 'probe-card', level: 'block', kind: 'composition', purpose: 'A probe.', composition: [] } as never] });
    expect(answer.accepted).toBe(false);
    expect(answer.problems.map(problem => problem.message).join(' ')).toContain('is full');
  });

  test('two makers of the same name at once get one project and one refusal', async () => {
    const { projects } = await fresh();
    const both = await Promise.all([projects.create('twin'), projects.create('twin')]);
    expect(both.filter(one => one.ok).length).toBe(1);
    expect(both.find(one => !one.ok)).toMatchObject({ status: 409 });
  });

  test('two makers at once cannot go over the most', async () => {
    const { projects } = await fresh({ max: 1 });
    const both = await Promise.all([projects.create('one-a'), projects.create('one-b')]);
    expect(both.filter(one => one.ok).length).toBe(1);
    expect(projects.names.length).toBe(1);
  });

  test('a stored project whose name is not valid, or not its path, is not started and touches no folder', async () => {
    const saved = new MemoryStore();
    const hash = 'a'.repeat(64);
    const file = (path: string, name: string): { path: string; content: string; base: string; version: number; at: string } => ({ path, content: JSON.stringify({ name, keyHash: hash, created: 'x' }), base: '', version: 0, at: 'x' });
    await saved.save([file(`${PROJECT_PREFIX}good-name/project.json`, '../../escape'), file(`${PROJECT_PREFIX}other/project.json`, 'different'), file(`${PROJECT_PREFIX}mcp/project.json`, 'mcp')]);
    const { projects, root } = await fresh({}, saved);
    expect(projects.names).toEqual([]);
    expect(readdirSync(root)).toEqual([]);
  });

  test('a stored project that cannot start still counts toward the most', async () => {
    const saved = new MemoryStore();
    await saved.save([{ path: `${PROJECT_PREFIX}bad-one/project.json`, content: JSON.stringify({ name: 'other', keyHash: 'x' }), base: '', version: 0, at: 'x' }]);
    const { projects } = await fresh({ max: 1 }, saved);
    expect((await projects.create('later')).ok).toBe(false);
  });

  test('wrong tries at the admin routes are counted and then stopped', async () => {
    let last = 0;
    for (let tries = 0; tries < 40; tries += 1) last = (await send('/projects', { key: 'wrong' })).status;
    expect(last).toBe(429);
  });

  test('a new key leaves the project running with its saved changes', async () => {
    const { projects, registries } = await fresh();
    await projects.create('keeps');
    const registry = registries.get('keeps') as Registry;
    registry.register({ words: { en: { 'k.v': 'Kept' } } });
    expect(typeof (await projects.rotate('keeps'))).toBe('string');
    expect(registries.get('keeps')).toBe(registry);
    expect(registry.definition.words['en']?.['k.v']).toBe('Kept');
  });
});

describe('changing a project key', () => {
  test('ends the old key\'s unused tickets and its open sockets', async () => {
    const rotate = async (): Promise<string> => (JSON.parse((await send('/projects/bolt/key', { method: 'POST', key: ADMIN })).body) as { key: string }).key;
    const oldKey = await rotate();
    const ticketFor = async (key: string): Promise<string> => (JSON.parse((await send('/p/bolt/live-ticket', { method: 'POST', key })).body) as { ticket: string }).ticket;
    const open = await ticketFor(oldKey);
    const unused = await ticketFor(oldKey);
    const closed = await new Promise<number>((resolve, reject) => {
      const socket = new WebSocket(`ws://127.0.0.1:${mainLive.port}/p/bolt/live?ticket=${open}`, { headers: { host: HOST } });
      socket.on('open', () => void rotate().then(() => undefined, reject));
      socket.on('close', code => resolve(code));
      socket.on('error', reject);
    });
    expect(closed).toBe(1008);
    expect(await connect('bolt', `?ticket=${unused}`)).toBe('refused');
  });
});

describe('who may make or rekey a project', () => {
  /** A bare server over one Projects, where the header stands for the caller: the write key, a maintainer, or a signed-in writer who is neither. */
  async function serve(): Promise<{ call: (path: string, who: string, body?: string) => Promise<number>; lines: string[] }> {
    const lines: string[] = [];
    const root = mkdtempSync(join(tmpdir(), 'inregister-projects-who-'));
    made.push(root);
    const projects = await Projects.open({
      root,
      library: join(scratch, 'library', 'library'),
      brand: { id: 'a', name: 'Calm and corporate', css: readFileSync(join(scratch, 'definition', 'brands', 'a.css'), 'utf8') },
      store: new MemoryStore(),
      hosts: [HOST],
      log: line => lines.push(line),
      isAdmin: req => req.headers.authorization !== undefined,
      maintainer: req => ({ 'Bearer key': 'write-key', 'Bearer maint': 'carol' })[req.headers.authorization ?? ''],
      start: (registry, project) => startLiveFor(registry, SOURCE_LIVE, { attach: true, urlPrefix: `/p/${project.name}`, public: { hosts: [HOST], writeKeyHash: project.keyHash } }),
    });
    const server = createServer((req, res) => void projects.before(req, res).then(done => { if (!done) { res.writeHead(404); res.end(); } }));
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    lives.push({ close: async () => { server.close(); await projects.close(); } } as unknown as Live);
    const port = (server.address() as { port: number }).port;
    const call = (path: string, who: string, body?: string): Promise<number> =>
      new Promise(resolve => {
        const req = request({ host: '127.0.0.1', port, path, method: 'POST', headers: { host: HOST, authorization: who } }, res => {
          res.resume();
          res.on('end', () => resolve(res.statusCode ?? 0));
        });
        req.end(body);
      });
    return { call, lines };
  }

  test('a signed-in writer who is not a maintainer can make neither a project nor a new key', async () => {
    const { call, lines } = await serve();
    expect(await call('/projects', 'Bearer writer', '{"name":"acme"}')).toBe(403);
    expect(await call('/projects/acme/key', 'Bearer writer')).toBe(403);
    expect(lines.filter(line => line.includes('was made') || line.includes('new key'))).toEqual([]);
  });

  test('the write key and a maintainer may, and each is logged with the actor and the name, never the key', async () => {
    const { call, lines } = await serve();
    expect(await call('/projects', 'Bearer key', '{"name":"acme"}')).toBe(201);
    expect(await call('/projects/acme/key', 'Bearer maint')).toBe(200);
    expect(lines).toContain('projects: acme was made by write-key');
    expect(lines).toContain('projects: acme was given a new key by carol');
    expect(lines.join('\n')).not.toMatch(/[0-9a-f]{40}/);
  });
});
