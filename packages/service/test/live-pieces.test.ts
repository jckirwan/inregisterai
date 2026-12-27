import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { assemble, loadDefinition, pieceKey } from '@inregister/definition';
import type { Piece, PieceIndex } from '@inregister/definition';
import { webFiles } from '../../generate/src/web.ts';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live, LiveOptions, StateValue } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';
import { startLiveFor } from '../src/serve.ts';

/** `/live` serves the index and the pieces of the definition (0124, #386). */

setDefaultTimeout(120_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];

/** A copy of the sample inside the repository, with the code paths of its cards rewritten to still reach the product. */
function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-pieces-${crypto.randomUUID().slice(0, 8)}`);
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

async function start(options: { public?: LiveOptions['public'] } = {}): Promise<{ registry: Registry; live: Live; root: string }> {
  const root = copySample();
  const registry = new Registry(root);
  const live = await startLiveFor(registry, SOURCE_LIVE, options.public === undefined ? {} : { public: { ...options.public, hosts: [...options.public.hosts] } });
  lives.push(live);
  return { registry, live, root };
}

function change(registry: Registry, what: Change): void {
  const answer = registry.register(what);
  if (!answer.accepted) throw new Error(JSON.stringify(answer.problems));
}

/** A block with one heading, taken from a shared word. `rank` is what a test changes, so only the block changes. */
const block = (name: string, rank: number, purpose = 'A block for the test.'): Change => ({ cards: [{ name, level: 'block', kind: 'composition', purpose, composition: [{ heading: { rank, text: { $word: WORD } } }] } as never] });
const WORD = Object.keys((JSON.parse(readFileSync(join(ROOT, 'definition', 'words', 'en.json'), 'utf8')) as object))[0]!;

interface Msg {
  type?: string;
  key?: string;
  version?: number;
  value?: string;
  message?: string;
}

class Client {
  readonly messages: Msg[] = [];
  closed: number | undefined;
  readonly socket: WebSocket;
  constructor(url: string) {
    this.socket = new WebSocket(`${url.replace('http', 'ws')}/live`);
    this.socket.on('message', data => this.messages.push(JSON.parse(data.toString()) as Msg));
    this.socket.on('close', code => (this.closed = code));
    this.socket.on('error', () => undefined);
  }
  open(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket.once('open', () => resolve());
      this.socket.once('error', reject);
    });
  }
  send(type: 'subscribe' | 'unsubscribe', keys: readonly string[]): void {
    this.socket.send(JSON.stringify({ v: 1, type, keys }));
  }
  states(key: string): Msg[] {
    return this.messages.filter(message => message.type === 'state' && message.key === key);
  }
  last(key: string): string {
    return this.states(key).at(-1)!.value!;
  }
  errors(key: string): Msg[] {
    return this.messages.filter(message => message.type === 'error' && message.key === key);
  }
  index(): PieceIndex {
    return JSON.parse(this.last('index')) as PieceIndex;
  }
  piece(name: string): Piece {
    return JSON.parse(this.last(pieceKey(name))) as Piece;
  }
  async until(check: () => boolean, what: string): Promise<void> {
    const end = Date.now() + 30_000;
    while (!check()) {
      if (Date.now() > end || this.closed !== undefined) throw new Error(`Timed out waiting for ${what} (closed: ${this.closed})`);
      await Bun.sleep(10);
    }
  }
  /** Takes every piece of an index, at most 60 keys at a time, and lets each key go, as a site does. */
  async fetch(names: readonly string[]): Promise<Record<string, Piece>> {
    const got: [string, Piece][] = [];
    for (let at = 0; at < names.length; at += 60) {
      const batch = names.slice(at, at + 60);
      this.send('subscribe', batch.map(pieceKey));
      await this.until(() => batch.every(name => this.states(pieceKey(name)).length > 0), 'a batch of pieces');
      this.send('unsubscribe', batch.map(pieceKey));
      got.push(...batch.map(name => [name, this.piece(name)] as [string, Piece]));
    }
    return Object.fromEntries(got);
  }
  close(): void {
    this.socket.close();
  }
}

const connect = async (live: Live): Promise<Client> => {
  const client = new Client(live.url.startsWith('https') ? `http://127.0.0.1:${live.port}` : live.url);
  await client.open();
  return client;
};

const valueOf = async (live: Live, key: string): Promise<any> => JSON.parse((await live.state(key))!.value);
const hashesOf = (pieces: Readonly<Record<string, Piece>>): Record<string, string> => Object.fromEntries(Object.entries(pieces).map(([name, piece]) => [name, piece.hash]));
const changedNames = (before: PieceIndex, after: PieceIndex): string[] => [...new Set([...Object.keys(before.pieces), ...Object.keys(after.pieces)])].filter(name => before.pieces[name] !== after.pieces[name]).sort();

/** What `generate` writes to `web/definition.json` for a definition folder. */
function built(root: string, fontBase?: string): Record<string, any> {
  const file = webFiles(loadDefinition(root), join(root, '..', 'out'), fontBase === undefined ? {} : { fontBase }).find(one => one.path === 'web/definition.json')!;
  return JSON.parse(String(file.content)) as Record<string, any>;
}

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

describe('the index and the pieces over /live', () => {
  let live: Live;
  let root: string;
  beforeAll(async () => {
    ({ live, root } = await start());
  });

  test('the pieces a site fetches assemble to what `definition` sends, and nothing more', async () => {
    const site = await connect(live);
    site.send('subscribe', ['index', 'brands']);
    await site.until(() => site.states('index').length > 0 && site.states('brands').length > 0, 'the index');
    const index = site.index();
    expect(index.salt).toBe((await valueOf(live, 'plan')).salt);
    const pieces = await site.fetch(Object.keys(index.pieces));
    expect(hashesOf(pieces)).toEqual({ ...index.pieces });
    expect(assemble(Object.fromEntries(Object.entries(pieces).map(([name, piece]) => [name, piece.value])))).toEqual(await valueOf(live, 'definition'));
    expect(site.messages.filter(message => message.type === 'error')).toEqual([]);
    site.close();
  });

  test('a build and the registry give the same hashes', async () => {
    const definition = built(root);
    expect(definition['index']).toEqual({ pieces: (await valueOf(live, 'index')).pieces });
  });

  test('a site fixed at build time has no index', () => {
    const fixed = copySample();
    const file = join(fixed, 'inregister.json');
    writeFileSync(file, JSON.stringify({ ...(JSON.parse(readFileSync(file, 'utf8')) as object), fixedAtBuild: true }));
    const definition = built(fixed);
    expect(definition['fixed']).toBe(true);
    expect(definition).not.toHaveProperty('index');
  });

  test('a key the registry does not have is said, by its key, and the connection stays', async () => {
    const site = await connect(live);
    const unknown = ['def:block:nope', 'def:', 'def:__proto__', 'def:constructor', 'def:block:__proto__', 'index:en', 'def'];
    site.send('subscribe', unknown);
    await site.until(() => unknown.every(key => site.errors(key).length > 0), 'every error');
    for (const key of unknown) expect(site.errors(key)[0]!.message).toBe(`There is no state with the key "${key}".`);
    // The keys were let go, so they take none of the 64 a connection may hold.
    const index = await valueOf(live, 'index');
    await site.fetch(Object.keys(index.pieces));
    expect(site.closed).toBeUndefined();
    site.close();
  });

  test('/state gives the same two shapes', async () => {
    const answer = (path: string): Promise<{ status: number; body: string }> =>
      new Promise((resolve, reject) => {
        const asked = request({ host: '127.0.0.1', port: live.port, path }, response => {
          const chunks: Buffer[] = [];
          response.on('data', (chunk: Buffer) => chunks.push(chunk));
          response.on('end', () => resolve({ status: response.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
        });
        asked.on('error', reject);
        asked.end();
      });
    const index = JSON.parse((JSON.parse((await answer('/state/index')).body) as StateValue).value) as PieceIndex;
    const app = JSON.parse((JSON.parse((await answer('/state/def:app')).body) as StateValue).value) as Piece;
    expect(app.hash).toBe(index.pieces['app']!);
    expect(Object.keys(app.value as object)).toEqual(['contract', 'plan']);
    expect((await answer('/state/def:nope')).status).toBe(404);
  });
});

describe('a change', () => {
  test('one changed block sends the index again with one new hash, and no other piece', async () => {
    const { live, registry } = await start();
    change(registry, block('piece-note', 2));
    const site = await connect(live);
    const other = 'words:en';
    site.send('subscribe', ['index', 'def:block:piece-note', pieceKey(other)]);
    await site.until(() => site.messages.length >= 3, 'the first values');
    const before = site.index();
    const count = site.messages.length;
    change(registry, block('piece-note', 3));
    await site.until(() => site.states('index').length === 2 && site.states('def:block:piece-note').length === 2, 'the change');
    await Bun.sleep(300);
    expect(site.messages.length).toBe(count + 2);
    expect(changedNames(before, site.index())).toEqual(['block:piece-note']);
    expect(site.piece('block:piece-note').hash).toBe(site.index().pieces['block:piece-note']!);
    expect(site.states('index')[1]!.version).toBe(site.states('index')[0]!.version! + 1);
    site.close();
  });

  test('a change to what a card says for its readers sends no piece, and the index names the same hashes (0143)', async () => {
    const { live, registry } = await start();
    change(registry, block('piece-said', 2, 'What it is for.'));
    const site = await connect(live);
    site.send('subscribe', ['index', 'def:block:piece-said']);
    await site.until(() => site.messages.length >= 2, 'the first values');
    const before = site.index();
    change(registry, block('piece-said', 2, 'What it is for, said better.'));
    await Bun.sleep(400);
    expect(site.states('def:block:piece-said')).toHaveLength(1);
    expect(changedNames(before, site.index())).toEqual([]);
    expect(JSON.stringify(site.piece('block:piece-said').value)).not.toContain('What it is for');
    site.close();
  });

  test('a refused change sends nothing', async () => {
    const { live, registry } = await start();
    const site = await connect(live);
    site.send('subscribe', ['index']);
    await site.until(() => site.states('index').length === 1, 'the index');
    const answer = registry.register({ cards: [{ name: 'piece-bad', level: 'block', kind: 'composition', purpose: 'A block that is refused.', composition: [{ 'no-such-block': {} }] } as never] });
    expect(answer.accepted).toBe(false);
    await Bun.sleep(400);
    expect(site.states('index')).toHaveLength(1);
    site.close();
  });

  test('a piece that is taken out is said by its key, and leaves the index', async () => {
    const { live, registry } = await start();
    change(registry, block('piece-gone', 2));
    const site = await connect(live);
    site.send('subscribe', ['index', 'def:block:piece-gone']);
    await site.until(() => site.messages.length >= 2, 'the first values');
    change(registry, { removeCards: ['piece-gone'] });
    await site.until(() => site.errors('def:block:piece-gone').length === 1 && site.states('index').length === 2, 'the removal');
    expect(site.errors('def:block:piece-gone')[0]!.message).toBe('There is no piece "block:piece-gone" any more. It was taken out of the registry.');
    expect(site.index().pieces).not.toHaveProperty(['block:piece-gone']);
    site.close();
  });

  test('a change while pieces are on the way ends with every piece matching the newest index', async () => {
    const { live, registry } = await start();
    change(registry, block('piece-busy', 2));
    const site = await connect(live);
    site.send('subscribe', ['index']);
    await site.until(() => site.states('index').length === 1, 'the index');
    const names = ['block:piece-busy', ...Object.keys(site.index().pieces).filter(name => name !== 'block:piece-busy')].slice(0, 60);
    site.send('subscribe', names.map(pieceKey));
    change(registry, block('piece-busy', 3));
    await site.until(() => names.every(name => site.states(pieceKey(name)).length > 0 && site.piece(name).hash === site.index().pieces[name]) && site.states('index').length === 2, 'the pieces to match');
    expect(JSON.stringify(site.piece('block:piece-busy').value)).toContain('"rank":3');
    site.close();
  });
});

describe('a hosted registry', () => {
  test('differs from a build only in the piece that holds font and picture addresses', async () => {
    const { live, root } = await start({ public: { hosts: ['demo.example'], writeKey: 'write-key-for-tests' } });
    const served = ((await valueOf(live, 'index')) as PieceIndex).pieces;
    const local = built(root)['index'].pieces as Record<string, string>;
    expect(changedNames({ pieces: local }, { pieces: served })).toEqual(['assets']);
    expect(built(root, 'https://demo.example')['index']).toEqual({ pieces: served });
  });
});
