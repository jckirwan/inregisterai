import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const CLI = resolve(import.meta.dir, '..', 'src', 'cli.ts');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

const SCREEN = `export function Screen() {
  return (
    <main>
      <div onClick={go}>Pay</div>
      <input id="a" />
    </main>
  );
}
`;

function app(files: Readonly<Record<string, string>> = { 'src/Screen.tsx': SCREEN }): string {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-ratchet-'));
  made.push(folder);
  write(folder, files);
  return folder;
}

function write(folder: string, files: Readonly<Record<string, string>>): void {
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(folder, name, '..'), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
}

function run(cwd: string, ...args: string[]): { code: number; out: string; err: string } {
  const done = Bun.spawnSync(['bun', CLI, ...args], { cwd, stdout: 'pipe', stderr: 'pipe' });
  return { code: done.exitCode, out: done.stdout.toString(), err: done.stderr.toString() };
}

/** Lines that are a finding: `path:line  what`. */
function findingLines(out: string): string[] {
  return out.split('\n').filter(line => /^ {2}\S+:\d+ {2}\S/.test(line));
}

function baselined(folder: string, ...extra: string[]): string {
  const written = run(folder, '.', '--no-report', '--write-baseline', 'drift-baseline.json', ...extra);
  expect(written.code).toBe(0);
  return join(folder, 'drift-baseline.json');
}

describe('--write-baseline', () => {
  test('writes version, groupBy, counts and sorted keys, and exits 0', () => {
    const folder = app();
    const file = baselined(folder);
    const baseline = JSON.parse(readFileSync(file, 'utf8')) as { version: number; groupBy: string; counts: Record<string, Record<string, number>>; keys: string[] };
    expect(baseline.version).toBe(1);
    expect(baseline.groupBy).toBe('1');
    expect(baseline.counts['src']?.['hand-rolled-control']).toBeGreaterThan(0);
    expect(baseline.keys.length).toBeGreaterThan(0);
    expect([...baseline.keys].sort()).toEqual(baseline.keys);
  });
});

describe('--baseline --ratchet', () => {
  test('moving code down 20 lines changes no key, so the ratchet passes', () => {
    const folder = app();
    baselined(folder);
    write(folder, { 'src/Screen.tsx': `${'\n'.repeat(20)}${SCREEN}` });
    const done = run(folder, '.', '--no-report', '--baseline', 'drift-baseline.json', '--ratchet');
    expect(done.code).toBe(0);
    expect(done.out).toContain('Ratchet passed.');
    expect(findingLines(done.out)).toEqual([]);
  });

  test('adding one hand-rolled button fails and prints exactly one new finding', () => {
    const folder = app();
    baselined(folder);
    write(folder, { 'src/Screen.tsx': SCREEN.replace('<input id="a" />', '<input id="a" />\n      <button onClick={again}>{label}</button>') });
    const done = run(folder, '.', '--no-report', '--baseline', 'drift-baseline.json', '--ratchet');
    expect(done.code).toBe(1);
    expect(done.out).toContain('Ratchet failed. 1 new finding since the baseline.');
    expect(findingLines(done.out)).toHaveLength(1);
    expect(done.out).toContain('src: controls built by hand went from');
  });

  test('a removed finding passes and says how many fewer, and names --write-baseline', () => {
    const folder = app();
    baselined(folder);
    write(folder, { 'src/Screen.tsx': SCREEN.replace('      <input id="a" />\n', '') });
    const done = run(folder, '.', '--no-report', '--baseline', 'drift-baseline.json', '--ratchet');
    expect(done.code).toBe(0);
    expect(done.out).toMatch(/\d+ fewer findings? than the baseline/);
    expect(done.out).toContain('--write-baseline');
  });

  test('a baseline written with --group-by 2 is used without --group-by', () => {
    const folder = app({ 'src/pages/Screen.tsx': SCREEN });
    const file = baselined(folder, '--group-by', '2');
    expect((JSON.parse(readFileSync(file, 'utf8')) as { counts: Record<string, unknown> }).counts['src/pages']).toBeDefined();
    write(folder, { 'src/pages/Screen.tsx': SCREEN.replace('<input id="a" />', '<input id="a" />\n      <button onClick={again}>{label}</button>') });
    const done = run(folder, '.', '--no-report', '--baseline', 'drift-baseline.json', '--ratchet');
    expect(done.code).toBe(1);
    expect(done.out).toContain('src/pages: controls built by hand went from');
  });

  test('--json keeps standard output as JSON and prints the ratchet to the error stream', () => {
    const folder = app();
    baselined(folder);
    const done = run(folder, '.', '--json', '--baseline', 'drift-baseline.json', '--ratchet');
    expect(done.code).toBe(0);
    expect((JSON.parse(done.out) as { formatVersion: number }).formatVersion).toBe(1);
    expect(done.err).toContain('Ratchet passed.');
  });
});

describe('setup problems exit 2', () => {
  const folder = app();
  baselined(folder);
  test.each([
    ['--ratchet alone', ['--ratchet']],
    ['--baseline alone', ['--baseline', 'drift-baseline.json']],
    ['a missing baseline', ['--baseline', 'nope.json', '--ratchet']],
    ['a different --group-by', ['--baseline', 'drift-baseline.json', '--ratchet', '--group-by', '2']],
    ['--ratchet with --write-baseline', ['--baseline', 'drift-baseline.json', '--ratchet', '--write-baseline', 'x.json']],
    ['a bad --group-by', ['--group-by', '0']],
  ])('%s', (_name, args) => {
    const done = run(folder, '.', '--no-report', ...args);
    expect(done.code).toBe(2);
    expect(done.err).not.toBe('');
  });
});

describe('keys in every output', () => {
  test('--json findings carry a 16-hex key and a folder, and formatVersion stays 1', () => {
    const folder = app();
    const parsed = JSON.parse(run(folder, '.', '--json').out) as { formatVersion: number; findings: { key: string; folder: string }[] };
    expect(parsed.formatVersion).toBe(1);
    expect(parsed.findings.length).toBeGreaterThan(0);
    for (const finding of parsed.findings) {
      expect(finding.key).toMatch(/^[0-9a-f]{16}$/);
      expect(finding.folder).toBe('src');
    }
  });

  test('a plain run writes findings.md with the key at the end of each entry', () => {
    const folder = app();
    expect(run(folder, '.').code).toBe(0);
    const md = readFileSync(join(folder, 'drift-scan', 'findings.md'), 'utf8');
    expect(md).toMatch(/Instead: .* \(key [0-9a-f]{16}\)/);
    expect(readFileSync(join(folder, 'drift-scan', 'index.html'), 'utf8')).toContain('Findings by folder');
  });
});
