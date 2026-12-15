import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { connect } from 'node:net';
import { join } from 'node:path';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';
import { MemoryStore, restore } from '../src/store.ts';
import { startLiveFor } from '../src/serve.ts';
import { readLimited } from '../src/body.ts';
import { PassThrough } from 'node:stream';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const KEY = 'secret-key-123';
const HOST = 'demo.example';
const made: string[] = [];
const lives: Live[] = [];
const sha = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

/** A copy of the sample inside the repository (the git-ignored `generated/`), so its code paths still reach the product. */
function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-assets-files-${crypto.randomUUID().slice(0, 8)}`);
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

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

// One real font file from the sample, so each test can start without it and upload it as a new file.
const SAMPLE = readdirSync(join(ROOT, 'definition', 'assets', 'files')).filter(name => name.endsWith('.woff2')).sort()[0] as string;
const FONT = new Uint8Array(readFileSync(join(ROOT, 'definition', 'assets', 'files', SAMPLE)));
const FONT_SHA = sha(FONT);
// A little more than the font, so a real font fits and a bigger body does not.
const LIMIT = FONT.length + 100;

interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  bytes: Buffer;
}

function send(live: Live, path: string, options: { method?: string; host?: string; headers?: Record<string, string>; body?: Uint8Array | string } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = { ...(options.host === undefined ? {} : { host: options.host }), ...options.headers };
    const req = request({ host: '127.0.0.1', port: live.port, path, method: options.method ?? 'GET', headers }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, bytes: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

async function start(limit = LIMIT): Promise<{ live: Live; root: string; registry: Registry }> {
  const root = copySample();
  // The sample file is taken out, so uploading it is uploading a new file.
  rmSync(join(root, 'assets', 'files', SAMPLE));
  const registry = new Registry(root);
  const live = await startLiveFor(registry, SOURCE_LIVE, { version: '0.5.0', public: { hosts: [HOST], writeKey: KEY }, maxAssetBytes: limit });
  lives.push(live);
  return { live, root, registry };
}

describe('PUT /assets/files', () => {
  let live: Live;
  let root: string;
  let registry: Registry;
  beforeAll(async () => {
    ({ live, root, registry } = await start());
  });
  const put = (body: Uint8Array | string, key: string | null = KEY, type = 'font/woff2'): Promise<Reply> =>
    send(live, '/assets/files', { method: 'PUT', host: HOST, headers: { 'content-type': type, ...(key === null ? {} : { authorization: `Bearer ${key}` }) }, body });
  const stored = (): string[] => readdirSync(join(root, 'assets', 'files'));

  test('refuses without the key and with a wrong key, and stores nothing', async () => {
    expect((await put(FONT, null)).status).toBe(401);
    expect((await put(FONT, 'wrong')).status).toBe(401);
    expect(stored()).not.toContain(`${FONT_SHA}.woff2`);
  });

  test('a refused key stops the body being read: the answer says the connection closes, and the connection is closed', async () => {
    const outcome = await new Promise<{ head: string; closed: boolean }>((resolve, reject) => {
      // It says it will send 500 MB and sends one piece, then waits. A server that reads on would wait for the rest.
      const socket = connect({ host: '127.0.0.1', port: live.port });
      let head = '';
      socket.on('data', chunk => (head += chunk.toString('latin1')));
      socket.on('error', () => undefined);
      socket.on('close', () => resolve({ head, closed: true }));
      socket.write(`PUT /assets/files HTTP/1.1\r\nhost: ${HOST}\r\ncontent-type: font/woff2\r\ncontent-length: 500000000\r\n\r\n`);
      socket.write(Buffer.alloc(64 * 1024));
      setTimeout(() => {
        socket.destroy();
        reject(new Error(`the connection stayed open. Heard: ${head}`));
      }, 3000).unref();
    });
    expect(outcome.head).toMatch(/^HTTP\/1\.1 401 /);
    expect(outcome.head.toLowerCase()).toContain('connection: close');
    expect(outcome.closed).toBe(true);
  });

  test('a body that is not WOFF2 is 415 and nothing is stored', async () => {
    const before = stored().length;
    const version = registry.version;
    const ttf = new Uint8Array([0, 1, 0, 0, 0, 12, 0, 0, 0, 0, 0, 0]);
    for (const body of [ttf, '<!doctype html><p>hi</p>', new Uint8Array(0), new Uint8Array([0x77, 0x4f, 0x46])]) {
      const reply = await put(body);
      expect(reply.status).toBe(415);
      expect(JSON.parse(reply.bytes.toString()).error).toMatch(/WOFF2/);
    }
    expect(stored().length).toBe(before);
    expect(registry.version).toBe(version);
  });

  test('the WOFF2 signature with nothing readable behind it is 415', async () => {
    const fake = new Uint8Array(200);
    fake.set([0x77, 0x4f, 0x46, 0x32]);
    expect((await put(fake)).status).toBe(415);
    expect((await put(FONT.slice(0, 40))).status).toBe(415);
    expect(stored()).not.toContain(`${sha(fake)}.woff2`);
  });

  test('a body whose declared length is over the limit is 413, and no byte of it is stored', async () => {
    const big = new Uint8Array(LIMIT + 1);
    big.set([0x77, 0x4f, 0x46, 0x32]);
    const reply = await put(big);
    expect(reply.status).toBe(413);
    expect(JSON.parse(reply.bytes.toString()).error).toMatch(/too large/);
    expect(stored().every(name => /^[0-9a-f]{64}\.(woff2|svg|webp)$/.test(name))).toBe(true);
    expect(stored()).not.toContain(`${sha(big)}.woff2`);
  });

  test('a font is stored by its hash, once, and the same bytes again are 200', async () => {
    const version = registry.version;
    const first = await put(FONT);
    expect(first.status).toBe(201);
    expect(JSON.parse(first.bytes.toString())).toEqual({ file: FONT_SHA, url: `/assets/files/${FONT_SHA}.woff2` });
    expect(new Uint8Array(readFileSync(join(root, 'assets', 'files', `${FONT_SHA}.woff2`)))).toEqual(FONT);
    expect(registry.definition.assetFiles[FONT_SHA]).toBeDefined();
    expect(registry.version).toBe(version + 1);
    const again = await put(FONT);
    expect(again.status).toBe(200);
    expect(JSON.parse(again.bytes.toString()).file).toBe(FONT_SHA);
    expect(registry.version).toBe(version + 1);
    expect(stored().filter(name => name === `${FONT_SHA}.woff2`).length).toBe(1);
  });

  test('GET gives the bytes with the headers a font needs, and HEAD the same headers', async () => {
    await put(FONT);
    const reply = await send(live, `/assets/files/${FONT_SHA}.woff2`, { host: HOST });
    expect(reply.status).toBe(200);
    expect(new Uint8Array(reply.bytes)).toEqual(FONT);
    expect(reply.headers['content-type']).toBe('font/woff2');
    expect(reply.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(reply.headers['access-control-allow-origin']).toBe('*');
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(reply.headers['content-length']).toBe(String(FONT.length));
    const head = await send(live, `/assets/files/${FONT_SHA}.woff2`, { host: HOST, method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(head.bytes.length).toBe(0);
    expect(head.headers['content-type']).toBe('font/woff2');
    expect(head.headers['content-length']).toBe(String(FONT.length));
  });

  test('an unknown or malformed name is 404', async () => {
    const other = '0'.repeat(64);
    for (const path of [
      `/assets/files/${other}.woff2`,
      `/assets/files/${FONT_SHA.toUpperCase()}.woff2`,
      `/assets/files/${FONT_SHA}.woff`,
      `/assets/files/${FONT_SHA}`,
      `/assets/files/${FONT_SHA.slice(1)}.woff2`,
      '/assets/files/..%2f..%2finregister.json',
      '/assets/files/..%2fcalls.woff2',
      `/assets/files/%2e%2e%2f${FONT_SHA}.woff2`,
      `/assets/files/${FONT_SHA}.woff2/extra`,
      `/assets/files/${FONT_SHA}.woff2%00`,
      '/assets/files/',
      '/assets/files',
    ]) {
      const reply = await send(live, path, { host: HOST });
      expect([path, reply.status]).toEqual([path, 404]);
    }
  });

  test('a sample file that ships with the definition is served too', async () => {
    const [name] = readdirSync(join(root, 'assets', 'files')).filter(file => file.endsWith('.woff2') && file !== `${FONT_SHA}.woff2`);
    const reply = await send(live, `/assets/files/${name}`, { host: HOST });
    expect(reply.status).toBe(200);
    expect(sha(reply.bytes)).toBe((name as string).replace('.woff2', ''));
  });

  test('the host check still applies', async () => {
    expect((await send(live, `/assets/files/${FONT_SHA}.woff2`, { host: 'evil.example' })).status).toBe(403);
    expect((await send(live, '/assets/files', { method: 'PUT', host: 'evil.example', headers: { authorization: `Bearer ${KEY}` }, body: FONT })).status).toBe(403);
  });
});

describe('uploaded files are kept through the store', () => {
  test('a font file is saved as base64 and laid back as the same bytes', async () => {
    const root = copySample();
    rmSync(join(root, 'assets', 'files', SAMPLE));
    const store = new MemoryStore();
    const kept = await restore(root, store);
    const registry = new Registry(root);
    kept.follow(registry);
    const added = registry.addAssetFile(FONT, { who: 'write-key' });
    expect(added).toMatchObject({ accepted: true, created: true, file: FONT_SHA });
    await kept.settled();
    const path = `assets/files/${FONT_SHA}.woff2`;
    expect(store.files.get(path)?.content).toBe(Buffer.from(FONT).toString('base64'));
    expect(store.files.get(path)?.by).toBe('write-key');
    // The disk is wiped.
    rmSync(join(root, 'assets', 'files', `${FONT_SHA}.woff2`));
    const again = await restore(root, store);
    expect(again.restored).toContain(path);
    expect(new Uint8Array(readFileSync(join(root, path)))).toEqual(FONT);
    // A restart in place keeps the file on disk, and the stored copy is still kept.
    const third = await restore(root, store);
    expect(third.dropped).toEqual([]);
  });
});

describe('registering a font entry', () => {
  const entry = (extra: Record<string, unknown> = {}): NonNullable<NonNullable<Change['assets']>['fonts']>[number] =>
    ({
      name: 'probe-font',
      kind: 'font',
      family: 'Probe Font',
      fallback: 'sans',
      licence: 'SIL Open Font Licence 1.1. Own test file',
      faces: [{ file: FONT_SHA, weight: '400', style: 'normal' }],
      ...extra,
    }) as never;

  test('is written to assets/<name>.json once its file is stored', () => {
    const root = copySample();
    const registry = new Registry(root);
    const answer = registry.register({ assets: { fonts: [entry()] } });
    expect(answer.accepted).toBe(true);
    expect(answer.written).toContain(join('assets', 'probe-font.json'));
    expect(JSON.parse(readFileSync(join(root, 'assets', 'probe-font.json'), 'utf8')).family).toBe('Probe Font');
    expect(registry.definition.fonts['probe-font']).toBeDefined();
  });

  test('a name that is not a safe file name is refused and nothing is written', () => {
    const root = copySample();
    const registry = new Registry(root);
    const version = registry.version;
    for (const name of ['../evil', 'Has Caps', 'a/b', '', '-x']) {
      const answer = registry.register({ assets: { fonts: [entry({ name })] } });
      expect(answer.accepted).toBe(false);
      expect(answer.problems[0]?.message).toMatch(/safe file name/);
    }
    expect(registry.version).toBe(version);
    expect(existsSync(join(root, 'evil.json'))).toBe(false);
  });

  test('an entry over 2 MB is refused', () => {
    const root = copySample();
    const registry = new Registry(root);
    const answer = registry.register({ assets: { fonts: [entry({ licence: 'x'.repeat(2 * 1024 * 1024) })] } });
    expect(answer.accepted).toBe(false);
    expect(answer.problems[0]?.message).toMatch(/too large/);
  });

  test('a font naming a file that is not stored is refused', () => {
    const root = copySample();
    const registry = new Registry(root);
    const version = registry.version;
    const answer = registry.register({ assets: { fonts: [entry({ faces: [{ file: 'f'.repeat(64), weight: '400', style: 'normal' }] })] } });
    expect(answer.accepted).toBe(false);
    expect(answer.version).toBe(version);
    expect(existsSync(join(root, 'assets', 'probe-font.json'))).toBe(false);
  });
});

describe('reading a body with a limit', () => {
  const fake = (headers: Record<string, string> = {}): PassThrough & { headers: Record<string, string> } => Object.assign(new PassThrough(), { headers });

  test('stops at the limit while the sender is still sending, and keeps nothing past it', async () => {
    const body = fake();
    const waiting = readLimited(body as never, 100);
    body.write(Buffer.alloc(60));
    body.write(Buffer.alloc(60));
    // The sender never ends the body. The answer must come anyway.
    expect(await waiting).toBe('too-large');
    expect(body.isPaused()).toBe(true);
    expect(body.listenerCount('data')).toBe(0);
  });

  test('a declared length over the limit is refused before a byte is read', async () => {
    const body = fake({ 'content-length': '101' });
    expect(await readLimited(body as never, 100)).toBe('too-large');
    expect(body.listenerCount('data')).toBe(0);
  });

  test('a body at the limit is read whole', async () => {
    const body = fake();
    const waiting = readLimited(body as never, 100);
    body.end(Buffer.alloc(100, 7));
    expect(await waiting).toEqual(Buffer.alloc(100, 7));
  });
});

describe('every font file in the sample is taken in at the door', () => {
  const names = readdirSync(join(ROOT, 'definition', 'assets', 'files')).filter(name => name.endsWith('.woff2'));
  test('including the files of scripts with no letters a to z (latin-ext, Cyrillic, Greek, Vietnamese)', async () => {
    const { live, root, registry } = await start(10_000_000);
    for (const name of names) rmSync(join(root, 'assets', 'files', name), { force: true });
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      const bytes = new Uint8Array(readFileSync(join(ROOT, 'definition', 'assets', 'files', name)));
      const reply = await send(live, '/assets/files', { method: 'PUT', host: HOST, headers: { 'content-type': 'font/woff2', authorization: `Bearer ${KEY}` }, body: bytes });
      expect([name, reply.status]).toEqual([name, 201]);
      expect(registry.definition.assetFiles[sha(bytes)]).toBeDefined();
    }
  });

  test('a TrueType file is still 415: the door wants the WOFF2 signature first', async () => {
    const arial = '/System/Library/Fonts/Supplemental/Arial.ttf';
    if (!existsSync(arial)) return;
    const { live } = await start(10_000_000);
    const reply = await send(live, '/assets/files', { method: 'PUT', host: HOST, headers: { 'content-type': 'font/woff2', authorization: `Bearer ${KEY}` }, body: new Uint8Array(readFileSync(arial)) });
    expect(reply.status).toBe(415);
  });
});

describe('a registry that knows its own address', () => {
  test('writes font addresses on its own origin, so a site that does not proxy still loads them', async () => {
    const { live, root } = await start();
    try {
      for (const key of ['brands', 'stylesheet']) {
        const reply = await send(live, `/state/${key}`, { host: HOST });
        expect(reply.status).toBe(200);
        const value = (JSON.parse(reply.bytes.toString('utf8')) as { value: string }).value;
        expect(value).toContain(`src: url("https://${HOST}/assets/files/`);
        expect(value).not.toContain('src: url("/assets/files/');
      }
      const definition = JSON.parse((JSON.parse((await send(live, '/state/definition', { host: HOST })).bytes.toString('utf8')) as { value: string }).value) as { fonts: { base: string; preload: Record<string, string[]> } };
      expect(definition.fonts.base).toBe(`https://${HOST}`);
      expect(definition.fonts.preload['a']?.[0]?.startsWith(`https://${HOST}/assets/files/`)).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
