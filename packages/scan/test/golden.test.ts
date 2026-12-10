import { beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/**
 * The scanner's output on the sample messy app, captured from `main` before the scanner learned config and presets.
 * Under the InRegisterAi preset it must stay byte for byte the same. Only the report's date may differ.
 */
const ROOT = resolve(import.meta.dir, '..', '..', '..');
const GOLDEN = join(import.meta.dir, 'golden');
const CLI = join('packages', 'scan', 'src', 'cli.ts');
const DATE = /\d{1,2} [A-Z][a-z]+ \d{4}/g;

function run(...extra: string[]): string {
  const done = Bun.spawnSync(['bun', CLI, 'apps/messy-app', '--definition', 'definition', ...extra], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  return done.stdout.toString();
}

function golden(name: string): string {
  return readFileSync(join(GOLDEN, name), 'utf8');
}

describe('golden: messy-app output is unchanged', () => {
  beforeAll(() => {
    Bun.spawnSync(['bun', 'run', 'generate'], { cwd: ROOT, stdout: 'ignore', stderr: 'ignore' });
  });

  test('text', () => {
    expect(run('--no-report')).toBe(golden('text.txt'));
  });

  test('json', () => {
    expect(run('--json')).toBe(golden('out.json'));
  });

  test('report', () => {
    const folder = mkdtempSync(join(tmpdir(), 'inregister-golden-'));
    try {
      const file = join(folder, 'report.html');
      run('--report', file);
      expect(readFileSync(file, 'utf8').replace(DATE, 'DATE')).toBe(golden('report.html').replace(DATE, 'DATE'));
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
