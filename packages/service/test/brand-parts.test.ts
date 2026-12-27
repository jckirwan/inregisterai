import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { BRAND_PART_JOIN, brandStylesheet, brandStylesheetParts } from '../../generate/src/web.ts';
import { startLive } from '../src/live.ts';
import type { Live } from '../src/live.ts';
import { Registry } from '../src/registry.ts';

/** The brands' stylesheet in parts, as the service serves it (record 0135). */
setDefaultTimeout(60_000);

const ROOT = realpathSync(join(import.meta.dir, '..', '..', '..'));
const made: string[] = [];
const lives: Live[] = [];
afterAll(async () => {
  for (const live of lives) await live.close().catch(() => undefined);
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const sample = loadDefinition(join(ROOT, 'definition'));

describe('the parts of the brands\' stylesheet', () => {
  test('joined, they are the sheet, and no two have one name', () => {
    const parts = brandStylesheetParts(sample);
    expect(parts.map(part => part.text).join(BRAND_PART_JOIN)).toBe(brandStylesheet(sample));
    expect(new Set(parts.map(part => part.name)).size).toBe(parts.length);
    for (const id of sample.manifest.brands) expect(parts.map(part => part.name)).toContain(`brand:${id}`);
    expect(parts.at(-1)?.name).toBe('mark');
  });

  test('a change to one brand changes no other brand\'s part, and the whole key still holds the whole sheet', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'brand-parts-'));
    made.push(folder);
    cpSync(join(ROOT, 'definition'), join(folder, 'definition'), { recursive: true });
    // The same place beside the definition, so code paths on cards still reach nothing new: only brands are read here.
    const registry = new Registry(join(folder, 'definition'));
    const live = await startLive(registry, { draw: async () => '', blocksCss: () => '' });
    lives.push(live);
    const index = async (): Promise<[string, string][]> => (JSON.parse((await live.state('brands:index'))!.value) as { parts: [string, string][] }).parts;
    const before = new Map(await index());
    expect(registry.register({ brands: { a: { '--color-action': '#123456' } } }).accepted).toBe(true);
    const after = await index();
    const changed = after.filter(([name, hash]) => before.get(name) !== hash).map(([name]) => name);
    expect(changed).toContain('brand:a');
    expect(changed).toContain('mark');
    for (const name of ['brand:b', 'brand:c', 'steps', 'fonts', 'print']) expect(changed).not.toContain(name);
    const texts = await Promise.all(after.map(async ([name]) => (JSON.parse((await live.state(`brands:part:${name}`))!.value) as { value: string }).value));
    expect(texts.join(BRAND_PART_JOIN)).toBe((await live.state('brands'))!.value);
    expect(await live.state('brands:part:nothing')).toBeUndefined();
    expect(await live.state('brands:part:__proto__')).toBeUndefined();
  });
});
