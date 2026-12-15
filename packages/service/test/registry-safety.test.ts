import { afterAll, describe, expect, test } from 'bun:test';
import { chmodSync, cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Registry } from '../src/registry.ts';
import type { RegistryEvent } from '../src/registry.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];

function copySample(): { tmp: string; root: string } {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-safety-'));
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
  for (const folder of made) {
    for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) if (entry.isDirectory()) chmodSync(join(entry.parentPath, entry.name), 0o755);
    rmSync(folder, { recursive: true, force: true });
  }
});

const WORDS = { words: { en: { 'probe.one': 'x' }, es: { 'probe.one': 'x' }, fr: { 'probe.one': 'x' } } };
const PAGE = { name: 'probe-page', kind: 'composition', level: 'page', purpose: 'x', route: '/probe', composition: [] } as never;

describe('register writes all or nothing', () => {
  test('a write that fails while staging leaves the folder as it was and the answer refused', () => {
    const { root } = copySample();
    const registry = new Registry(root);
    const events: RegistryEvent[] = [];
    registry.subscribe(event => events.push(event));
    const before = snapshot(root);
    chmodSync(join(root, 'contract'), 0o555);
    const answer = registry.register({ ...WORDS, state: { probe: { purpose: 'p', shape: { a: 'string' }, initial: { a: '' } } } } as never);
    chmodSync(join(root, 'contract'), 0o755);
    expect(answer.accepted).toBe(false);
    expect(answer.version).toBe(1);
    expect(answer.written).toEqual([]);
    expect(answer.problems).toHaveLength(1);
    expect(answer.problems[0]?.message).toContain('Nothing was written');
    expect(snapshot(root)).toEqual(before);
    expect(registry.version).toBe(1);
    expect(events).toEqual([]);
    registry.find('x');
    expect(registry.version).toBe(1);
    expect(events).toEqual([]);
  });

  test('a write that fails after other files were put in place is rolled back', () => {
    const { root } = copySample();
    const registry = new Registry(root);
    expect(registry.register({ cards: [PAGE] }).accepted).toBe(true);
    const before = snapshot(root);
    chmodSync(join(root, 'pages'), 0o555);
    const answer = registry.register({ ...WORDS, removeCards: ['probe-page'] });
    chmodSync(join(root, 'pages'), 0o755);
    expect(answer.accepted).toBe(false);
    expect(answer.problems[0]?.message).toContain('Nothing was written');
    expect(snapshot(root)).toEqual(before);
    expect(registry.version).toBe(2);
    expect(registry.definition.entries['probe-page']).toBeDefined();
    expect(registry.definition.words['en']?.['probe.one']).toBeUndefined();
  });
});

describe('after a write', () => {
  test('a failing generated write still notifies, answers accepted, and warns', () => {
    const { tmp, root } = copySample();
    writeFileSync(join(tmp, 'notadir'), 'x');
    const registry = new Registry(root, { outDir: join(tmp, 'notadir') });
    const events: RegistryEvent[] = [];
    registry.subscribe(event => events.push(event));
    const answer = registry.register(WORDS);
    expect(answer.accepted).toBe(true);
    expect(answer.version).toBe(2);
    expect(answer.problems.some(problem => problem.severity === 'warning' && problem.message.includes('generated'))).toBe(true);
    expect(registry.definition.words['en']?.['probe.one']).toBe('x');
    expect(events.map(event => event.version)).toEqual([2]);
  });

  test('a listener that throws does not stop the others or the answer', () => {
    const { root } = copySample();
    const registry = new Registry(root);
    const heard: number[] = [];
    registry.subscribe(() => {
      throw new Error('bad listener');
    });
    registry.subscribe(event => heard.push(event.version));
    const answer = registry.register(WORDS);
    expect(answer.accepted).toBe(true);
    expect(heard).toEqual([2]);
  });

  test('no temporary files are left behind', () => {
    const { root } = copySample();
    const registry = new Registry(root);
    const before = Object.keys(snapshot(root)).length;
    registry.register({ cards: [PAGE] });
    const after = Object.keys(snapshot(root));
    expect(after.length).toBe(before + 1);
    expect(after.some(path => path.includes('.ir-tmp'))).toBe(false);
    expect(existsSync(join(root, 'pages', 'probe-page.json'))).toBe(true);
  });
});

describe('an edit made outside the service', () => {
  test('bumps the version and tells subscribers with an empty written list', async () => {
    const { root } = copySample();
    const registry = new Registry(root);
    const events: RegistryEvent[] = [];
    registry.subscribe(event => events.push(event));
    await Bun.sleep(20);
    const file = join(root, 'words', 'en.json');
    const words = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;
    writeFileSync(file, JSON.stringify({ ...words, 'probe.outside': 'x' }, null, 2));
    registry.find('x');
    expect(registry.version).toBe(2);
    expect(events).toEqual([{ version: 2, written: [] }]);
    registry.find('x');
    expect(events).toHaveLength(1);
  });
});

describe('a brand value that would change the stylesheet is refused at the door', () => {
  const VALUES = ['#fff; } body{display:none} .x{y:z', 'red }', 'a /* b', 'a\nb', '@import "x"', 'url(x)', 'expression(1)', '<b>', 'a\\b', 'image-set("a.png" 1x)', '-webkit-image-set("a.png" 1x)', 'src("a.png")', 'linear-gradient(red, blue)', 'a"b'];
  for (const value of VALUES) {
    test(`refuses ${JSON.stringify(value)}`, () => {
      const { root } = copySample();
      const registry = new Registry(root);
      const before = snapshot(root);
      const answer = registry.register({ brands: { a: { '--color-surface': value } } });
      expect(answer.accepted).toBe(false);
      expect(answer.version).toBe(1);
      expect(answer.written).toEqual([]);
      expect(answer.problems.some(problem => problem.message.includes('--color-surface'))).toBe(true);
      expect(snapshot(root)).toEqual(before);
    });
  }

  test('a plain value still goes in', () => {
    const { root } = copySample();
    const answer = new Registry(root).register({ brands: { a: { '--color-action': '#123456' } } });
    expect(answer.accepted).toBe(true);
  });
});
