import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { createGateway } from '../../gateway/src/index.ts';
import { libraryFiles } from '../../release/src/library.ts';
import { followRegistry } from '../../web/src/follow.ts';
import { SOURCE_LIVE } from '../src/cli.ts';
import { startDrawService } from '../src/draw-service.ts';
import type { Live } from '../src/live.ts';
import { MemoryStore } from '../src/store.ts';
import { Projects } from '../src/projects.ts';
import { Registry } from '../src/registry.ts';
import { startLiveFor } from '../src/serve.ts';

/** A site follows a project on a hosted registry with the client the product ships (#380, 0123). */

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

const stops: (() => unknown)[] = [];
let key = '';

afterAll(async () => {
  for (const stop of stops) await stop();
});

async function until(check: () => boolean, what: string): Promise<void> {
  const end = Date.now() + 20_000;
  while (!check()) {
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await Bun.sleep(20);
  }
}

const project = (): string => `http://127.0.0.1:${mainLive.port}/p/acme`;

/** A change to the project's brand, through its one door. */
async function paint(colour: string): Promise<void> {
  const said = await tool('acme', key, 'register', { brands: { a: { '--color-action': colour } } });
  expect(said).toContain('Accepted');
}

describe('following a project', () => {
  beforeAll(async () => {
    const made = await send('/projects', { method: 'POST', key: ADMIN, body: '{"name":"acme"}' });
    key = (JSON.parse(made.body) as { key: string }).key;
  });

  test('a site gets a change over /live, with a code from its own gateway and no key', async () => {
    const gateway = createGateway({ contract: { calls: {} }, clientOf: () => 'caller', live: { registry: project(), key } });
    const given: string[] = [];
    const site = Bun.serve({
      port: 0,
      hostname: '127.0.0.1',
      async fetch(asked) {
        const answered = await gateway.handle(asked);
        given.push(await answered.clone().text());
        return answered;
      },
    });
    stops.push(() => site.stop(true));
    const values: string[] = [];
    const stop = followRegistry(project(), { keys: ['brands'], ticket: `http://127.0.0.1:${site.port}/ir-gateway/live-ticket`, onState: state => values.push(state.value) });
    stops.push(stop);
    await until(() => values.length === 1, 'the brands');
    await paint('#123456');
    await until(() => values.length === 2, 'the change');
    expect(values[1]).toContain('#123456');
    expect(given.join('\n')).not.toContain(key);
  });

  test('the index and a piece travel on the same socket, behind the same code (0124)', async () => {
    const got = new Map<string, string>();
    const ticket = async (): Promise<string> => (JSON.parse((await send('/p/acme/live-ticket', { method: 'POST', key })).body) as { ticket: string }).ticket;
    const stop = followRegistry(project(), { keys: ['index', 'def:app'], ticket, onState: state => got.set(state.key, state.value) });
    stops.push(stop);
    await until(() => got.size === 2, 'the index and a piece');
    const index = JSON.parse(got.get('index')!) as { pieces: Record<string, string> };
    expect((JSON.parse(got.get('def:app')!) as { hash: string }).hash).toBe(index.pieces['app']!);
    // Not without a code, and not over HTTP without the key.
    expect((await send('/p/acme/state/index')).status).toBe(401);
    expect((await send('/p/acme/state/def:app')).status).toBe(401);
  });

  test('the drawing service follows it with the key itself', async () => {
    const lines: string[] = [];
    const definition = JSON.parse(readFileSync(join(ROOT, 'generated', 'web', 'definition.json'), 'utf8')) as Record<string, unknown>;
    const drawing = await startDrawService({
      definition,
      key: 'a-draw-key-of-at-least-thirty-two-characters',
      follow: project(),
      followKey: key,
      drawerFile: join(ROOT, 'packages', 'service', 'src', 'draw-worker.ts'),
      drawerArgs: [join(ROOT, 'generated', 'web', 'registered.ts')],
      log: line => lines.push(line),
    });
    stops.push(() => drawing.close());
    // The project has no page yet, so what arrived is judged and not taken. That it was judged says it arrived over /live.
    await until(() => lines.some(line => line.includes("the registry's definition 1")), 'the definition over /live');
    expect(lines.join('\n')).not.toContain(key);
  });
});
