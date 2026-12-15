import { afterAll, beforeEach, describe, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Registry } from '../src/registry.ts';
import type { Change } from '../src/registry.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];

type SetIn = NonNullable<NonNullable<Change['assets']>['iconSets']>[number];

function copySample(): { tmp: string; root: string } {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-assets-'));
  made.push(tmp);
  cpSync(join(ROOT, 'definition'), join(tmp, 'definition'), { recursive: true });
  cpSync(join(ROOT, 'registered'), join(tmp, 'registered'), { recursive: true });
  cpSync(join(ROOT, 'recipes'), join(tmp, 'recipes'), { recursive: true });
  return { tmp, root: join(tmp, 'definition') };
}

function snapshot(folder: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) files[join(entry.parentPath, entry.name)] = readFileSync(join(entry.parentPath, entry.name), 'utf8');
  }
  return files;
}

afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

let tmp = '';
let root = '';
let registry: Registry;

beforeEach(() => {
  ({ tmp, root } = copySample());
  registry = new Registry(root);
});

const brandmarks = (extra: Record<string, unknown> = {}): SetIn =>
  ({
    name: 'brandmarks',
    kind: 'icon-set',
    style: 'line',
    viewBox: '0 0 24 24',
    licence: 'Own work, MIT',
    icons: { rocket: [['path', { d: 'M12 2l4 8-4 12-4-12z' }]] },
    ...extra,
  }) as unknown as SetIn;

function expectRefused(change: Change, mention?: RegExp): void {
  const files = snapshot(tmp);
  const version = registry.version;
  const answer = registry.register(change);
  expect(answer.accepted).toBe(false);
  expect(answer.written).toEqual([]);
  expect(answer.version).toBe(version);
  expect(answer.problems.length).toBeGreaterThan(0);
  if (mention !== undefined) expect(answer.problems.map(problem => `${problem.code} ${problem.message}`).join('\n')).toMatch(mention);
  expect(registry.version).toBe(version);
  expect(snapshot(tmp)).toEqual(files);
}

describe('registering an icon set', () => {
  test('registers a set, then a page may use it', () => {
    const first = registry.register({ assets: { iconSets: [brandmarks()] } });
    expect(first.accepted).toBe(true);
    expect(first.written).toContain(join('assets', 'brandmarks.json'));
    expect(JSON.parse(readFileSync(join(root, 'assets', 'brandmarks.json'), 'utf8')).icons.rocket).toBeDefined();
    expect(registry.definition.iconSets['brandmarks']).toBeDefined();

    const second = registry.register({ edits: [{ card: 'home-page', at: '', append: { icon: { name: 'brandmarks:rocket' } } }] });
    expect(second.problems.filter(problem => problem.severity === 'error')).toEqual([]);
    expect(second.accepted).toBe(true);
  });

  test('refuses a set with a script element, and writes nothing', () => {
    expectRefused({ assets: { iconSets: [brandmarks({ icons: { rocket: [['script', {}]] } })] } }, /IR801/);
    expect(existsSync(join(root, 'assets', 'brandmarks.json'))).toBe(false);
  });

  test('refuses a brand switching to a set that lacks a used icon', () => {
    expectRefused({ assets: { iconSets: [brandmarks()] }, brands: { b: { '--icon-set': 'brandmarks' } } }, /IR80[35]/);
  });

  test('refuses a set name that is not a safe file name', () => {
    for (const name of ['../evil', 'Evil', 'a/b', '', 'a.b']) {
      expectRefused({ assets: { iconSets: [brandmarks({ name })] } }, /file name/);
    }
    expect(existsSync(join(tmp, 'evil.json'))).toBe(false);
  });

  test('refuses an oversized set with a plain message', () => {
    const icons: Record<string, unknown> = {};
    for (let index = 0; index < 20000; index++) icons[`icon-${index}`] = [['path', { d: 'M'.repeat(120) }]];
    expectRefused({ assets: { iconSets: [brandmarks({ icons })] } }, /too large/);
  });

  test('refuses a set that takes the base set name', () => {
    expectRefused({ assets: { iconSets: [brandmarks({ name: 'lucide' })] } }, /IR810|base set/);
    expect(existsSync(join(tmp, 'assets', 'lucide.json'))).toBe(false);
  });

  test('refuses a set with no icons without crashing', () => {
    expectRefused({ assets: { iconSets: [brandmarks({ icons: undefined })] } }, /IR809|"icons"/);
  });
});
