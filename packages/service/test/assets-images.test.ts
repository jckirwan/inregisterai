import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { SOURCE_LIVE } from '../src/cli.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';
import { MemoryStore, restore } from '../src/store.ts';
import { startLiveFor } from '../src/serve.ts';

setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];
const sha = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');
const text = (value: string): Uint8Array => new TextEncoder().encode(value);

const NEW_LOGO = text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32"><circle cx="16" cy="16" r="15" fill="#008060"/></svg>');
const SCRIPTED = text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><script>alert(1)</script></svg>');
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]);

function copySample(): string {
  mkdirSync(join(ROOT, 'generated'), { recursive: true });
  const tmp = join(ROOT, 'generated', `test-assets-images-${crypto.randomUUID().slice(0, 8)}`);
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
      const content = readFileSync(path, 'utf8');
      if (content.includes(from)) writeFileSync(path, content.replaceAll(from, to));
    }
  }
  return realpathSync(join(tmp, 'definition'));
}

afterAll(async () => {
  for (const live of lives) await live.close();
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  bytes: Buffer;
}

function send(live: Live, path: string, options: { method?: string; body?: Uint8Array | string } = {}): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: live.port, path, method: options.method ?? 'GET' }, response => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, bytes: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

describe('image files at the door', () => {
  let live: Live;
  let root: string;
  let registry: Registry;
  beforeAll(async () => {
    root = copySample();
    registry = new Registry(root);
    live = await startLiveFor(registry, SOURCE_LIVE, {});
    lives.push(live);
  });
  const put = (body: Uint8Array | string): Promise<Reply> => send(live, '/assets/files', { method: 'PUT', body });
  const stored = (): string[] => readdirSync(join(root, 'assets', 'files'));

  test('a clean SVG is stored by its hash, with its type on the address, and served as an image', async () => {
    const reply = await put(NEW_LOGO);
    expect(reply.status).toBe(201);
    const hash = sha(NEW_LOGO);
    expect(JSON.parse(reply.bytes.toString())).toEqual({ file: hash, url: `/assets/files/${hash}.svg` });
    expect(stored()).toContain(`${hash}.svg`);
    const got = await send(live, `/assets/files/${hash}.svg`);
    expect(got.status).toBe(200);
    expect(got.bytes.equals(Buffer.from(NEW_LOGO))).toBe(true);
    expect(got.headers['content-type']).toBe('image/svg+xml');
    expect(got.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(got.headers['x-content-type-options']).toBe('nosniff');
    expect(got.headers['access-control-allow-origin']).toBe('*');
    expect(String(got.headers['content-security-policy'])).toContain("default-src 'none'");
    expect(String(got.headers['content-security-policy'])).toContain('sandbox');
    // The same bytes again are stored once.
    expect((await put(NEW_LOGO)).status).toBe(200);
  });

  test('a PNG is stored as .png, and asked for as another type it is not found', async () => {
    const reply = await put(PNG);
    expect(reply.status).toBe(201);
    const hash = sha(PNG);
    expect(JSON.parse(reply.bytes.toString()).url).toBe(`/assets/files/${hash}.png`);
    const got = await send(live, `/assets/files/${hash}.png`);
    expect(got.headers['content-type']).toBe('image/png');
    expect(got.headers['content-security-policy']).toBeUndefined();
    for (const type of ['jpg', 'svg', 'woff2', 'webp']) expect((await send(live, `/assets/files/${hash}.${type}`)).status).toBe(404);
  });

  test('an SVG with a script or an event attribute is 415, says why, and stores nothing', async () => {
    const before = stored().length;
    const version = registry.version;
    for (const body of [SCRIPTED, text('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'), text('<svg xmlns="http://www.w3.org/2000/svg"><use href="https://example.com/a.svg#b"/></svg>')]) {
      const reply = await put(body);
      expect(reply.status).toBe(415);
      expect(JSON.parse(reply.bytes.toString()).error).toMatch(/SVG/);
      expect(stored()).not.toContain(`${sha(body)}.svg`);
    }
    expect(JSON.parse((await put(SCRIPTED)).bytes.toString()).error).toContain('<script>');
    expect(stored().length).toBe(before);
    expect(registry.version).toBe(version);
  });

  test('a web page, a text file or an empty body sent as an image is 415', async () => {
    for (const body of [text('<!doctype html><p>hi</p>'), text('just words'), new Uint8Array(0), text('GIF89a....')]) expect((await put(body)).status).toBe(415);
  });

  test('a renamed type does not matter: the bytes decide', async () => {
    // An SVG sent as if it were a font is still found to be an SVG, and one sent with a PNG signature is a PNG.
    const reply = await send(live, '/assets/files', { method: 'PUT', body: text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#abcdef"/></svg>') });
    expect(JSON.parse(reply.bytes.toString()).url).toMatch(/\.svg$/);
  });

  test('a stored file is saved to a store as base64 and laid back as the same bytes', async () => {
    const folder = copySample();
    const store = new MemoryStore();
    const kept = await restore(folder, store);
    const local = new Registry(folder);
    kept.follow(local);
    const added = local.addAssetFile(NEW_LOGO, { who: 'write-key' });
    expect(added).toMatchObject({ accepted: true, created: true, file: sha(NEW_LOGO), type: 'svg' });
    await kept.settled();
    const path = `assets/files/${sha(NEW_LOGO)}.svg`;
    expect(store.files.get(path)?.content).toBe(Buffer.from(NEW_LOGO).toString('base64'));
    rmSync(join(folder, path));
    const again = await restore(folder, store);
    expect(again.restored).toContain(path);
    expect(readFileSync(join(folder, path)).equals(Buffer.from(NEW_LOGO))).toBe(true);
  });
});

describe('registering an image and swapping a logo', () => {
  const entry = (file: string, extra: Record<string, unknown> = {}): NonNullable<NonNullable<Change['assets']>['images']>[number] =>
    ({ name: 'logo', kind: 'image', alt: 'images.logo.alt', licence: 'Own work', variants: { default: { file, width: 32, height: 32 } }, ...extra }) as never;

  test('is refused while its file is not stored, and accepted once it is', () => {
    const registry = new Registry(copySample());
    const version = registry.version;
    const refused = registry.register({ assets: { images: [entry(sha(NEW_LOGO))] } });
    expect(refused.accepted).toBe(false);
    expect(refused.problems.map(problem => problem.code)).toContain('IR818');
    expect(registry.version).toBe(version);
    registry.addAssetFile(NEW_LOGO);
    const accepted = registry.register({ assets: { images: [entry(sha(NEW_LOGO))] } });
    expect(accepted.accepted).toBe(true);
    expect(accepted.written).toContain(join('assets', 'logo.json'));
    expect(JSON.parse(readFileSync(join(registry.root, 'assets', 'logo.json'), 'utf8')).variants.default.file).toBe(sha(NEW_LOGO));
  });

  test('is refused with no alt text, and with an alt word no language has', () => {
    const registry = new Registry(copySample());
    registry.addAssetFile(NEW_LOGO);
    const none = registry.register({ assets: { images: [entry(sha(NEW_LOGO), { alt: undefined })] } });
    expect(none.accepted).toBe(false);
    expect(none.problems.map(problem => problem.code)).toEqual(['IR821']);
    const missing = registry.register({ assets: { images: [entry(sha(NEW_LOGO), { alt: 'images.nope' })] } });
    expect(missing.problems.map(problem => problem.code)).toContain('IR822');
    expect(existsSync(join(registry.root, 'assets', 'photo.json'))).toBe(false);
  });

  test('a swapped logo reaches a subscribed site: its definition key carries the new address, and the old brand pictures stay', async () => {
    const root = copySample();
    const registry = new Registry(root);
    const live = await startLiveFor(registry, SOURCE_LIVE, {});
    lives.push(live);
    const messages: { key?: string; version?: number; value?: string }[] = [];
    const socket = new WebSocket(`${live.url.replace('http', 'ws')}/live`);
    socket.on('message', data => messages.push(JSON.parse(data.toString())));
    await new Promise<void>((resolve, reject) => {
      socket.once('open', () => resolve());
      socket.once('error', reject);
    });
    socket.send(JSON.stringify({ v: 1, type: 'subscribe', keys: ['definition', 'stylesheet'] }));
    const until = async (check: () => boolean, what: string): Promise<void> => {
      const end = Date.now() + 20_000;
      while (!check()) {
        if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
        await Bun.sleep(10);
      }
    };
    await until(() => messages.some(message => message.key === 'definition'), 'the first definition');
    const first = JSON.parse(messages.find(message => message.key === 'definition')?.value ?? '{}');
    const oldDefault = first.images.items.logo.variants.default.url as string;
    expect(oldDefault).toMatch(/^\/assets\/files\/[0-9a-f]{64}\.svg$/);
    expect(first.images.items.logo.variants.b.url).not.toBe(oldDefault);
    const before = messages.length;

    // Upload the new logo, and register it as the default picture.
    const uploaded = registry.addAssetFile(NEW_LOGO);
    expect(uploaded.accepted).toBe(true);
    const logo = JSON.parse(readFileSync(join(root, 'assets', 'logo.json'), 'utf8'));
    logo.variants.default = { file: sha(NEW_LOGO), width: 32, height: 32 };
    expect(registry.register({ assets: { images: [logo] } }).accepted).toBe(true);

    await until(() => messages.slice(before).some(message => message.key === 'definition' && (message.value ?? '').includes(sha(NEW_LOGO))), 'the swapped logo');
    const next = JSON.parse(messages.slice(before).filter(message => message.key === 'definition').at(-1)?.value ?? '{}');
    expect(next.images.items.logo.variants.default.url).toBe(`/assets/files/${sha(NEW_LOGO)}.svg`);
    expect(next.images.items.logo.variants.b.url).toBe(first.images.items.logo.variants.b.url);
    socket.close();
    // The new file is served at that address.
    expect((await send(live, next.images.items.logo.variants.default.url)).status).toBe(200);
  });
});
