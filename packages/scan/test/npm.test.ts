import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SCAN = resolve(import.meta.dir, '..');
const OUT = mkdtempSync(join(tmpdir(), 'inregister-npm-'));
const FIXTURE = join(SCAN, 'test', 'fixtures', 'generic-react', 'app');
const made: string[] = [OUT];

function node(cwd: string, ...args: string[]): { code: number; out: string; err: string } {
  // A clean PATH-only environment, so nothing Bun-specific leaks in.
  const done = Bun.spawnSync(['node', join(OUT, 'dist', 'cli.js'), ...args], { cwd, stdout: 'pipe', stderr: 'pipe', env: { PATH: process.env['PATH'] ?? '' } });
  return { code: done.exitCode, out: done.stdout.toString(), err: done.stderr.toString() };
}

beforeAll(() => {
  const built = Bun.spawnSync(['bun', join(SCAN, 'build.ts'), OUT], { stdout: 'pipe', stderr: 'pipe' });
  if (built.exitCode !== 0) throw new Error(built.stderr.toString());
}, 60_000);
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

describe('the npm package', () => {
  test('is @inregisterai/scan with a bin, public, for Node 22 or later', () => {
    const pkg = JSON.parse(readFileSync(join(OUT, 'package.json'), 'utf8')) as Record<string, unknown>;
    expect(pkg['name']).toBe('@inregisterai/scan');
    expect(pkg['private']).toBeUndefined();
    expect(pkg['bin']).toEqual({ 'inregisterai-scan': 'dist/cli.js' });
    expect(pkg['engines']).toEqual({ node: '>=22' });
    expect(pkg['dependencies']).toBeUndefined();
    expect(pkg['license']).toBe('Apache-2.0');
    expect(pkg['repository']).toEqual({ type: 'git', url: 'git+https://github.com/jckirwan/inregisterai.git', directory: 'packages/scan' });
    expect(pkg['bugs']).toEqual({ url: 'https://github.com/jckirwan/inregisterai/issues' });
    for (const file of ['README.md', 'LICENSE', 'NOTICE', 'CHANGELOG.md']) expect(existsSync(join(OUT, file))).toBe(true);
  });

  test('the command starts with a node shebang and never calls Bun', () => {
    const cli = readFileSync(join(OUT, 'dist', 'cli.js'), 'utf8');
    expect(cli.startsWith('#!/usr/bin/env node\n')).toBe(true);
    expect(cli).not.toMatch(/\bBun\./);
  });

  test('runs on node against the fixture and reads its settings', () => {
    const result = node(FIXTURE, '.', '--no-report');
    expect(result.err).toBe('');
    expect(result.code).toBe(0);
    expect(result.out).toContain('Use Button from @acme/ui.');
    expect(result.out).toContain('usePayInvoiceMutation');
  });

  test('runs on node with no settings file, using the generic preset', () => {
    const app = mkdtempSync(join(tmpdir(), 'inregister-npm-app-'));
    made.push(app);
    writeFileSync(join(app, 'Screen.tsx'), 'export function Screen() {\n  return <main style={{ color: "#ff0000" }}><button>Go</button></main>;\n}\n');
    const result = node(app, '.', '--json');
    expect(result.code).toBe(0);
    const json = JSON.parse(result.out) as Record<string, unknown>;
    expect(json['formatVersion']).toBe(1);
    expect(json['filesRead']).toBe(1);
  });

  test('runs on node: writes a baseline, ratchets against it, and prints SARIF', () => {
    const app = mkdtempSync(join(tmpdir(), 'inregister-npm-ratchet-'));
    made.push(app);
    writeFileSync(join(app, 'Screen.tsx'), 'export function Screen() {\n  return <main style={{ color: "#ff0000" }}><button>Go</button></main>;\n}\n');
    const written = node(app, '.', '--no-report', '--write-baseline', 'base.json');
    expect(written.code).toBe(0);
    const ratchet = node(app, '.', '--no-report', '--baseline', 'base.json', '--ratchet');
    expect(ratchet.code).toBe(0);
    expect(ratchet.out).toContain('Ratchet passed.');
    writeFileSync(join(app, 'Screen.tsx'), 'export function Screen() {\n  return <main style={{ color: "#ff0000" }}><button>Go</button><button>More</button></main>;\n}\n');
    expect(node(app, '.', '--no-report', '--baseline', 'base.json', '--ratchet').code).toBe(1);
    const sarif = JSON.parse(node(app, '.', '--format', 'sarif').out) as { version: string; runs: { tool: { driver: { version: string } } }[] };
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs[0]?.tool.driver.version).toBe('0.3.0');
  });

  test('--help prints the npx usage and exits 0', () => {
    const result = node(OUT, '--help');
    expect(result.code).toBe(0);
    expect(result.out).toContain('npx @inregisterai/scan <folder>');
  });
});
