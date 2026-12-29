/** Regions register through the door (record 0156): added by anyone, one of them the default, taken out by the maintainer. */
import { afterAll, beforeEach, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];
let root = '';
let registry: Registry;
const file = (): string => readFileSync(join(root, 'inregister.json'), 'utf8');
const manifest = (): Record<string, unknown> => JSON.parse(file()) as Record<string, unknown>;

beforeEach(() => {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-regions-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  root = join(tmp, 'definition');
  registry = new Registry(root);
});
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function accepted(change: Change, maintainer = false): void {
  const answer = registry.register(change, { who: 'someone', maintainer });
  expect(answer.problems.filter(one => one.severity === 'error')).toEqual([]);
  expect(answer).toMatchObject({ accepted: true, written: ['inregister.json'] });
}
function refused(change: unknown, maintainer = false): string[] {
  const [before, version] = [file(), registry.version];
  const answer = registry.register(change as Change, { who: 'someone', maintainer });
  expect(answer.accepted).toBe(false);
  expect(file()).toBe(before);
  expect(registry.version).toBe(version);
  return answer.problems.map(one => one.code);
}

describe('regions at the door', () => {
  test('any writer adds them, with a default one, and the rest of the file stays', () => {
    const before = manifest();
    accepted({ regions: ['NZ', 'AU'], defaultRegion: 'NZ' });
    expect(manifest()).toEqual({ ...before, regions: ['NZ', 'AU'], defaultRegion: 'NZ' });
    expect(registry.definition.manifest).toMatchObject({ regions: ['NZ', 'AU'], defaultRegion: 'NZ' });
    accepted({ regions: ['AU', 'GB'] });
    expect(manifest()['regions']).toEqual(['NZ', 'AU', 'GB']);
    accepted({ defaultRegion: 'GB' });
    accepted({ defaultRegion: null });
    expect(manifest()).not.toHaveProperty('defaultRegion');
  });

  test('a region already there is no change, and is refused as one', () => {
    accepted({ regions: ['NZ'] });
    expect(refused({ regions: ['NZ'] })).toEqual(['IR900']);
  });

  test('what is not a region, or a default not listed, is refused by the check', () => {
    expect(refused({ regions: ['UK'] })).toEqual(['IR228']);
    expect(refused({ defaultRegion: 'NZ' })).toEqual(['IR229']);
  });

  test('the wrong kind of thing is refused in words', () => {
    for (const change of [{ regions: 'NZ' }, { regions: [7] }, { defaultRegion: 7 }, { remove: { regions: 'NZ' } }, { defaultRegion: null }]) expect(refused(change, true)).toEqual(['IR900']);
  });

  test('only the maintainer takes one out, and never the default one', () => {
    accepted({ regions: ['NZ', 'AU'], defaultRegion: 'NZ' });
    expect(refused({ remove: { regions: ['AU'] } })).toEqual(['IR907']);
    expect(refused({ remove: { regions: ['NZ'] } }, true)).toEqual(['IR908']);
    expect(refused({ remove: { regions: ['GB'] } }, true)).toEqual(['IR900']);
    expect(refused({ regions: ['AU'], remove: { regions: ['AU'] } }, true)).toEqual(['IR900']);
    accepted({ remove: { regions: ['AU'] } }, true);
    accepted({ remove: { regions: ['NZ'] }, defaultRegion: null }, true);
    expect(manifest()).not.toHaveProperty('regions');
  });

  test('a region and a language go in beside each other and neither writes over the other', () => {
    accepted({ regions: ['NZ'] });
    const { languages } = manifest();
    accepted({ regions: ['AU'] });
    expect(manifest()['languages']).toEqual(languages);
  });

  test('find and get show them by code and by name', () => {
    accepted({ regions: ['NZ', 'AU'], defaultRegion: 'NZ' });
    expect(registry.findKinds('regions')).toContain('NZ: New Zealand (default)');
    expect(registry.findKinds('zealand region')).toContain('NZ: New Zealand');
    expect(registry.parts('AU')[0]?.note).toContain('<ir-page region="AU">');
  });
});
