import { afterEach, describe, expect, test } from 'bun:test';
import { followDefinition } from '../src/follow-definition.ts';
import type { WebDefinition } from '../src/definition.ts';
import { standInRegistry } from './stand-in-registry.ts';
import type { StandIn } from './stand-in-registry.ts';

/** The brands' stylesheet followed in parts (record 0135), against a stand-in registry. */

const stops: (() => void)[] = [];
const registries: StandIn[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  for (const registry of registries.splice(0)) registry.stop();
});

async function until(check: () => boolean, what: string, ms = 5_000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await Bun.sleep(5);
  }
}
const settle = (): Promise<unknown> => Bun.sleep(100);

const BUILT = { manifest: { name: 'shop', languages: ['en'] }, entries: {}, contract: { calls: {}, actions: {}, state: {} }, plan: { owners: {}, names: {}, always: [], pages: {} } } as unknown as WebDefinition;

/** Sets the parts and then the index, as the registry does: a part's hash is its text here. */
function serve(registry: StandIn, parts: Record<string, string>): void {
  for (const [name, value] of Object.entries(parts)) registry.set(`brands:part:${name}`, JSON.stringify({ hash: value, value }));
  registry.set('brands:index', JSON.stringify({ parts: Object.entries(parts) }));
}

function follow(parts: Record<string, string>): { registry: StandIn; sheets: string[]; asked: () => string[] } {
  const registry = standInRegistry();
  registries.push(registry);
  serve(registry, parts);
  const sheets: string[] = [];
  stops.push(followDefinition(registry.url, { built: BUILT, only: 'app', keys: ['brands'], onState: state => sheets.push(state.value) }));
  return { registry, sheets, asked: () => registry.asked.filter(key => key.startsWith('brands:part:')) };
}

describe('the brands\' stylesheet in parts', () => {
  test('is handed over whole, in the order of the index, as the key "brands"', async () => {
    const site = follow({ head: 'h', 'brand:a': 'a1', 'brand:b': 'b1', mark: 'm1' });
    await until(() => site.sheets.length === 1, 'the sheet');
    expect(site.sheets).toEqual(['h\na1\nb1\nm1']);
    expect(site.registry.asked).not.toContain('brands');
  });

  test('a change to one brand asks for that brand and the mark only', async () => {
    const site = follow({ head: 'h', 'brand:a': 'a1', 'brand:b': 'b1', mark: 'm1' });
    await until(() => site.sheets.length === 1, 'the sheet');
    const before = site.asked().length;
    serve(site.registry, { head: 'h', 'brand:a': 'a2', 'brand:b': 'b1', mark: 'm2' });
    await until(() => site.sheets.length === 2, 'the change');
    expect(site.asked().slice(before)).toEqual(['brands:part:brand:a', 'brands:part:mark']);
    expect(site.sheets[1]).toBe('h\na2\nb1\nm2');
  });

  test('half of a change is never shown', async () => {
    const site = follow({ 'brand:a': 'a1', mark: 'm1' });
    await until(() => site.sheets.length === 1, 'the sheet');
    site.registry.silent.add('brands:part:mark');
    serve(site.registry, { 'brand:a': 'a2', mark: 'm2' });
    await settle();
    expect(site.sheets).toHaveLength(1);
    site.registry.silent.delete('brands:part:mark');
    site.registry.release(['brands:part:mark']);
    await until(() => site.sheets.length === 2, 'the whole change');
    expect(site.sheets[1]).toBe('a2\nm2');
  });

  test('a brand taken out leaves the sheet', async () => {
    const site = follow({ 'brand:a': 'a1', 'brand:b': 'b1', mark: 'm1' });
    await until(() => site.sheets.length === 1, 'the sheet');
    serve(site.registry, { 'brand:a': 'a1', mark: 'm2' });
    await until(() => site.sheets.length === 2, 'the smaller sheet');
    expect(site.sheets[1]).toBe('a1\nm2');
  });
});
