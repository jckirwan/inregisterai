import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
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

/**
 * The scan runs in a folder of its own, with the sample and the messy app linked in and its own generated files. The
 * shared `generated/` is never written while another test, or another run, reads it.
 */
const HERE = mkdtempSync(join(tmpdir(), 'inregister-golden-run-'));

function run(...extra: string[]): string {
  const done = Bun.spawnSync(['bun', join(ROOT, CLI), 'apps/messy-app', '--definition', 'definition', ...extra], { cwd: HERE, stdout: 'pipe', stderr: 'pipe' });
  return done.stdout.toString();
}

function golden(name: string): string {
  return readFileSync(join(GOLDEN, name), 'utf8');
}

describe('golden: messy-app output is unchanged', () => {
  beforeAll(() => {
    for (const name of ['definition', 'registered', 'recipes', 'packages']) symlinkSync(join(ROOT, name), join(HERE, name));
    mkdirSync(join(HERE, 'apps'));
    symlinkSync(join(ROOT, 'apps', 'messy-app'), join(HERE, 'apps', 'messy-app'));
    const made = Bun.spawnSync(['bun', join(ROOT, 'packages', 'generate', 'src', 'cli.ts'), 'definition', 'generated'], { cwd: HERE, stdout: 'pipe', stderr: 'pipe' });
    if (made.exitCode !== 0) throw new Error(made.stderr.toString());
  }, 60_000);
  afterAll(() => rmSync(HERE, { recursive: true, force: true }));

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
