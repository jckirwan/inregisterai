import { afterAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Registry } from '../src/registry.ts';

/** Words under 12px at the door (0082): refused with nothing said, registered with a warning once the site says so. */
const ROOT = join(import.meta.dir, '..', '..', '..');
const made: string[] = [];

function copySample(manifest: Record<string, unknown> = {}): string {
  const tmp = mkdtempSync(join(tmpdir(), 'inregister-small-words-'));
  made.push(tmp);
  for (const folder of ['definition', 'registered', 'recipes']) cpSync(join(ROOT, folder), join(tmp, folder), { recursive: true });
  const file = join(tmp, 'definition', 'inregister.json');
  writeFileSync(file, JSON.stringify({ ...(JSON.parse(readFileSync(file, 'utf8')) as object), ...manifest }, null, 2));
  return join(tmp, 'definition');
}

afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const smaller = { brands: { a: { '--text-small': '0.6875rem' } } } as never;

describe('small words through the door', () => {
  test('with nothing said the change is refused (IR512)', () => {
    const answer = new Registry(copySample()).register(smaller);
    expect(answer.accepted).toBe(false);
    expect(answer.problems.map(problem => problem.code)).toContain('IR512');
  });

  test('a site that says so has the change accepted and written, with the warning (IR526)', () => {
    const root = copySample({ smallWords: { least: '10px', reason: 'Second lines on a dense screen.' } });
    const registry = new Registry(root);
    const answer = registry.register(smaller);
    expect(answer.accepted).toBe(true);
    expect(answer.problems.filter(problem => problem.severity === 'error')).toEqual([]);
    expect(answer.problems.map(problem => problem.where)).toContain('brands/a.css: --text-small');
    expect(readFileSync(join(root, 'brands', 'a.css'), 'utf8')).toContain('--text-small: 0.6875rem;');
  });
});
