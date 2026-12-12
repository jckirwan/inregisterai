import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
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
        library,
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
    const found = await tool('acme', keys['acme'] as string, 'find', { query: 'tooltip' });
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
      library: join(scratch, 'library'),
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
