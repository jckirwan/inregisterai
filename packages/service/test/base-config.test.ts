/**
 * The base config and a registry (0132): the door writes a definition's own files and never the base, saved copies at the
 * old paths are dealt with at start, and a project keeps the brand it started from.
 */
import { afterAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { NEUTRAL_BRAND, loadDefinition } from '@inregister/definition';
import { libraryFiles } from '../../release/src/library.ts';
import { failures } from '../src/guard.ts';
import { Projects } from '../src/projects.ts';
import type { StarterBrand } from '../src/projects.ts';
import { Registry } from '../src/registry.ts';
import { MemoryStore, restore } from '../src/store.ts';

setDefaultTimeout(60_000);
const ROOT = join(import.meta.dir, '..', '..', '..');
const BASE = join(ROOT, 'packages', 'definition', 'base', 'brands');
const made: string[] = [];
afterAll(() => made.forEach(folder => rmSync(folder, { recursive: true, force: true })));

const temp = (): string => {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-base-door-'));
  made.push(folder);
  return folder;
};
function sample(): string {
  const tmp = temp();
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  // The sample's behaviour cards name their code in packages/.
  symlinkSync(join(ROOT, 'packages'), join(tmp, 'packages'));
  return join(tmp, 'definition');
}
const base = (): string => ['floors.json', 'optional.json', 'scales.json', 'shared.css', 'neutral.css'].map(file => readFileSync(join(BASE, file), 'utf8')).join('\0');
const sha = (text: string): string => createHash('sha256').update(text).digest('hex');
const saved = (path: string, content: string, was: string, version: number) => ({ path, content, base: sha(was), version, at: '2026-12-01T00:00:00.000Z' });

describe('the door over the base', () => {
  test('writes a new scale step as the definition\'s own, and leaves the base as it is', () => {
    const root = sample();
    const before = base();
    const registry = new Registry(root);
    const settings = { '--space-9': '128px' };
    const answer = registry.register({ scales: { space: { steps: [9] } }, brands: { a: settings, b: settings, c: settings } });
    expect([answer.accepted, answer.problems.filter(problem => problem.severity === 'error')]).toEqual([true, []]);
    expect(JSON.parse(readFileSync(join(root, 'brands', 'scales.json'), 'utf8'))).toEqual({ scales: { space: { steps: [9] } } });
    expect(loadDefinition(root).scales['space']!.steps.at(-1)).toBe(9);
    expect(base()).toBe(before);
  });

  test('writes a shared setting over the base one in the definition\'s own file', () => {
    const root = sample();
    const before = base();
    const answer = new Registry(root).register({ brands: { shared: { '--dot-size': '12px' } } });
    expect([answer.accepted, answer.written]).toEqual([true, ['brands/shared.css']]);
    expect(loadDefinition(root).sharedTokens['--dot-size']).toBe('12px');
    expect(base()).toBe(before);
  });
});

describe('a store saved before the base moved', () => {
  test('drops the copies at the old paths, with what was saved in the same change, and starts clean', async () => {
    const root = sample();
    const before = base();
    // What an older deployment's repository held at these paths, and what its registry saved over them.
    const was = { shared: readFileSync(join(BASE, 'shared.css'), 'utf8'), scales: readFileSync(join(BASE, 'scales.json'), 'utf8'), floors: readFileSync(join(BASE, 'floors.json'), 'utf8') };
    const brand = readFileSync(join(root, 'brands', 'a.css'), 'utf8');
    const store = new MemoryStore();
    await store.save([
      saved('brands/shared.css', was.shared.replace('--dot-size: 10px', '--dot-size: 12px'), was.shared, 2),
      saved('brands/a.css', `${brand}--dot-size: 14px;\n`, brand, 2),
      saved('brands/scales.json', was.scales, was.scales, 3),
      saved('brands/floors.json', was.floors, was.floors, 3),
      saved('brands/b.css', `${readFileSync(join(root, 'brands', 'b.css'), 'utf8')}/* changed through the door */\n`, readFileSync(join(root, 'brands', 'b.css'), 'utf8'), 4),
    ]);
    const lines: string[] = [];
    const kept = await restore(root, store, line => lines.push(line));
    expect([...kept.dropped].sort()).toEqual(['brands/a.css', 'brands/floors.json', 'brands/scales.json', 'brands/shared.css']);
    // A change that touched none of the moved files comes back.
    expect(kept.restored).toEqual(['brands/b.css']);
    expect(kept.held).toBeUndefined();
    expect(lines.join('\n')).toContain('the repository\'s own copy has changed');
    for (const file of ['scales.json', 'floors.json']) expect(existsSync(join(root, 'brands', file))).toBe(false);
    // The sample's shared file is the repository's own, not the stored copy.
    expect(readFileSync(join(root, 'brands', 'shared.css'), 'utf8')).toBe(readFileSync(join(ROOT, 'definition', 'brands', 'shared.css'), 'utf8'));
    expect(failures(root)).toEqual([]);
    expect(base()).toBe(before);
    expect((await store.load()).map(file => file.path)).toEqual(['brands/b.css']);
  });

  test('lays back the definition\'s own files saved after the move', async () => {
    const root = sample();
    const store = new MemoryStore();
    const first = await restore(root, store);
    const registry = new Registry(root);
    const stop = first.follow(registry);
    const settings = { '--space-9': '128px' };
    expect(registry.register({ scales: { space: { steps: [9] } }, brands: { a: settings, b: settings, c: settings } }).accepted).toBe(true);
    await first.settled();
    stop();
    const again = sample();
    const kept = await restore(again, store);
    expect(kept.dropped).toEqual([]);
    expect(loadDefinition(again).scales['space']!.steps.at(-1)).toBe(9);
  });
});

describe('a project', () => {
  const earlier: StarterBrand = { id: 'a', name: 'Calm and corporate', css: readFileSync(join(ROOT, 'definition', 'brands', 'a.css'), 'utf8') };

  test('made now starts from the neutral brand, and one made before keeps what it started from', async () => {
    const tmp = temp();
    for (const file of libraryFiles(loadDefinition(join(ROOT, 'definition')), '')) {
      mkdirSync(dirname(join(tmp, file.path)), { recursive: true });
      writeFileSync(join(tmp, file.path), file.content);
    }
    const store = new MemoryStore();
    await store.save([{ path: '~projects/older/project.json', content: JSON.stringify({ name: 'older', keyHash: 'a'.repeat(64), created: '2026-12-01' }), base: '', version: 0, at: '2026-12-01' }]);
    const running = new Map<string, Registry>();
    const open = () =>
      Projects.open({
        root: join(tmp, 'projects'),
        library: join(tmp, 'library'),
        brand: NEUTRAL_BRAND,
        earlierBrand: earlier,
        store,
        hosts: ['example.test'],
        isAdmin: () => true,
        start: async (registry, project) => {
          running.set(project.name, registry);
          return { url: project.name, close: async () => undefined, dropSubscribers: () => undefined } as never;
        },
      });
    const check = () => {
      expect(running.get('older')!.definition.manifest.brands).toEqual(['a']);
      expect(running.get('newer')!.definition.manifest.brands).toEqual(['neutral']);
      expect(failures(running.get('newer')!.root)).toEqual([]);
    };
    const first = await open();
    expect((await first.create('newer')).ok).toBe(true);
    check();
    await first.close();
    running.clear();
    const second = await open();
    check();
    await second.close();
  });
});
