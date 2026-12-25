import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from 'bun:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

/**
 * A report read through a pipe is whole, its last line included, whatever its length, and the exit code is the verdict's.
 * The reader starts late, so the pipe is full when the command is done.
 */
setDefaultTimeout(120_000);

const PACKAGES = resolve(import.meta.dir, '..', '..');
const folder = mkdtempSync(join(tmpdir(), 'inregister-long-'));
const put = (file: string, text: string): string => {
  mkdirSync(dirname(join(folder, file)), { recursive: true });
  writeFileSync(join(folder, file), text);
  return join(folder, file);
};

beforeAll(() => {
  for (const name of ['release', 'scan', 'migrate']) execFileSync(process.execPath, [join(PACKAGES, name, 'build.ts'), join(folder, name)], { stdio: 'ignore' });
}, 600_000);
afterAll(() => rmSync(folder, { recursive: true, force: true }));

function piped(args: readonly string[]): { status: number | null; length: number; last: string } {
  const done = spawnSync('bash', ['-o', 'pipefail', '-c', '"$@" 2>&1 | (sleep 2; cat)', 'bash', 'node', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, cwd: folder });
  return { status: done.status, length: done.stdout.length, last: done.stdout.trimEnd().split('\n').at(-1)! };
}

describe('a report longer than a pipe holds', () => {
  test("the release's check ends with its verdict", () => {
    put('def/inregister.json', JSON.stringify({ name: 'Long', brands: ['a'], defaultBrand: 'a', brandNames: { a: 'A' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library: '../release/library' }));
    put('def/brands/a.css', `:root {\n${Array.from({ length: 2000 }, (_, i) => `  --not-a-setting-${i}: 1px;`).join('\n')}\n}\n`);
    put('def/brands/shared.css', '/* none */\n');
    put('def/words/en.json', '{}\n');
    const said = piped([join(folder, 'release', 'cli.mjs'), 'check', join(folder, 'def')]);
    expect(said.length).toBeGreaterThan(64 * 1024);
    expect(said.last).toMatch(/^Check failed: \d+ errors?, \d+ warnings?\./);
    expect(said.status).toBe(1);
  });

  test('a scan ends with why it was blocked', () => {
    put('site/src/App.tsx', `export default () => (<div>\n${Array.from({ length: 2000 }, (_, i) => `  <p style={{ color: '#${(0x100000 + i).toString(16)}' }}>a</p>`).join('\n')}\n</div>);\n`);
    const said = piped([join(folder, 'scan', 'dist', 'cli.js'), join(folder, 'site', 'src'), '--json', '--no-report', '--fail-on', 'typed-in-colour']);
    expect(said.length).toBeGreaterThan(64 * 1024);
    expect(said.last).toContain('Blocked. Found:');
    expect(said.status).toBe(1);
  });

  test('migrate ends with what is left', () => {
    const findings = put('findings.json', execFileSync('node', [join(folder, 'scan', 'dist', 'cli.js'), join(folder, 'site', 'src'), '--json', '--no-report'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }));
    const keys = (JSON.parse(execFileSync('cat', [findings], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })) as { findings: { key: string }[] }).findings.map(one => one.key);
    put('keys.json', JSON.stringify({ expected: Array.from({ length: 20 }, () => keys).flat() }));
    const said = piped([join(folder, 'migrate', 'dist', 'cli.js'), 'verify', findings, findings, '--keys', join(folder, 'keys.json')]);
    expect(said.length).toBeGreaterThan(64 * 1024);
    expect(said.last).toContain('are still there:');
    expect(said.status).toBe(1);
  });
});
