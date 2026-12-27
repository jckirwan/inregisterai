/**
 * The clean-up of unused files (record 0135): it lists first, and takes out only a file that nothing has named since it was
 * uploaded.
 */
import { afterAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Registry } from '../src/registry.ts';
import { neverNamed } from '../src/clean-up.ts';
import { startLive } from '../src/live.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];
let root = '';
let registry: Registry;

beforeEach(() => {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-clean-up-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  root = join(tmp, 'definition');
  registry = new Registry(root);
});
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const svg = (size: number): Uint8Array => new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><path d="M0 0h${size}v${size}z"/></svg>`);
const hashOf = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');
const stored = (hash: string): string => join(root, 'assets', 'files', `${hash}.svg`);
const upload = (size: number): string => {
  const bytes = svg(size);
  expect(registry.addAssetFile(bytes).accepted).toBe(true);
  return hashOf(bytes);
};
const image = (file: string) => ({ assets: { images: [{ name: 'probe', kind: 'image' as const, decorative: true, licence: 'CC0-1.0', variants: { default: { file, width: 7, height: 7 } } }] } });

describe('the clean-up of unused files', () => {
  test('lists first and writes nothing, then takes out what was listed', () => {
    const hash = upload(7);
    const version = registry.version;
    const list = registry.register({ cleanUp: 'list' });
    expect(list.accepted).toBe(true);
    expect(list.written).toEqual([]);
    expect(list.problems.map(problem => problem.code)).toEqual(['IR910']);
    expect(list.problems[0]?.message).toContain(hash);
    expect(registry.version).toBe(version);
    expect(existsSync(stored(hash))).toBe(true);
    expect(registry.register({ cleanUp: [hash] }).accepted).toBe(true);
    expect(existsSync(stored(hash))).toBe(false);
    expect(neverNamed(root)).toEqual([]);
  });

  test('a file anything ever named is never listed again, so an older build still finds it', () => {
    const hash = upload(7);
    expect(registry.register(image(hash) as never).accepted).toBe(true);
    expect(registry.register({ remove: { assets: ['probe'] } }).accepted).toBe(true);
    expect(registry.register({ cleanUp: 'list' }).problems).toEqual([]);
    const refused = registry.register({ cleanUp: [hash] });
    expect(refused.problems.map(problem => problem.code)).toEqual(['IR911']);
    expect(existsSync(stored(hash))).toBe(true);
  });

  test('a file a canned answer names is left, and so is a file that was there before the list', () => {
    const hash = upload(9);
    mkdirSync(join(root, 'contract', 'mock'), { recursive: true });
    writeFileSync(join(root, 'contract', 'mock', 'probe.call.json'), JSON.stringify({ src: `/assets/files/${hash}.svg` }));
    expect(registry.register({ cleanUp: 'list' }).problems).toEqual([]);
  });

  test('is sent alone', () => {
    const hash = upload(7);
    expect(registry.register({ cleanUp: [hash], removeCards: [] }).problems.map(problem => problem.code)).toEqual(['IR912']);
    expect(existsSync(stored(hash))).toBe(true);
  });
});

describe('content handed in for a page', () => {
  test('is a use: what only it names is not listed or taken out, also after a restart', async () => {
    const hash = upload(11);
    const live = await startLive(registry, { draw: async () => '', blocksCss: () => '' });
    try {
      const put = await fetch(`${live.url}/content/pricing-page`, { method: 'PUT', body: JSON.stringify({ title: `/assets/files/${hash}.svg`, intro: 'Plans.', faq: [] }) });
      expect([put.status, await put.text()]).toEqual([200, 'Content for "pricing-page" is in place.']);
      expect(registry.register({ cleanUp: 'list' }).problems).toEqual([]);
      expect(registry.register({ cleanUp: [hash] }).problems.map(problem => problem.code)).toEqual(['IR911']);
      expect(existsSync(stored(hash))).toBe(true);
    } finally {
      await live.close();
    }
    // The content is gone with the process. The file stays struck.
    expect(neverNamed(root)).toEqual([]);
    expect(new Registry(root).register({ cleanUp: 'list' }).problems).toEqual([]);
  });
});
