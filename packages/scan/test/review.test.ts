import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { readRtkEndpoints } from '../src/contract.ts';
import { matchesAny } from '../src/glob.ts';
import { isSharedSource } from '../src/shared.ts';
import { readTokenFiles, themeFromTokens } from '../src/tokens.ts';

const CLI = resolve(import.meta.dir, '..', 'src', 'cli.ts');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function folderWith(files: Readonly<Record<string, string>>): string {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-review-'));
  made.push(folder);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(folder, name, '..'), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
  return folder;
}

function run(cwd: string, ...args: string[]): { code: number; out: string; err: string } {
  const done = Bun.spawnSync(['bun', CLI, ...args], { cwd, stdout: 'pipe', stderr: 'pipe' });
  return { code: done.exitCode, out: done.stdout.toString(), err: done.stderr.toString() };
}

const SCREEN = 'export function Screen() {\n  return <main><button>{a}</button></main>;\n}\n';

describe('review fixes', () => {
  test('a folder given where a file is expected is read, not a crash', () => {
    const app = folderWith({
      'app/src/Screen.tsx': SCREEN,
      'ui/src/index.ts': 'export function Button() {}\n',
      'tokens/brand.css': ':root { --color-primary: #0f766e; }\n',
      'app/drift-scan.config.json': JSON.stringify({ shared: { packageExports: [{ entry: '../ui/src', importPath: '@acme/ui' }] }, tokens: { css: ['../tokens'] } }),
    });
    const result = run(join(app, 'app'), '.');
    expect(result.code).toBe(0);
    expect(result.out).toContain('Use Button from @acme/ui.');
  });

  test('any other failure while loading exits 2 with a plain message, not 1', () => {
    const app = folderWith({ 'src/Screen.tsx': SCREEN, 'drift-scan.config.json': JSON.stringify({ shared: { packageExports: [{ entry: 'lib.ts', importPath: '@x' }] } }) });
    mkdirSync(join(app, 'lib.ts', 'index.ts', 'deeper'), { recursive: true });
    const result = run(app, '.');
    expect(result.code).toBe(2);
    expect(result.err).not.toContain('    at ');
  });

  test('RTK endpoints are read whatever the builder is called', () => {
    expect(readRtkEndpoints("endpoints: (build) => ({ getPosts: build.query({ query: () => '/posts' }) })")).toEqual([
      { name: 'getPosts', method: 'GET', path: '/posts', hook: 'useGetPostsQuery' },
    ]);
  });

  test('brace patterns and bare folder names match', () => {
    expect(matchesAny('src/a.tsx', ['src/**/*.{ts,tsx}'])).toBe(true);
    expect(matchesAny('src/a.css', ['src/**/*.{ts,tsx}'])).toBe(false);
    expect(matchesAny('src/dev/a.tsx', ['src/dev'])).toBe(true);
    expect(matchesAny('src/dev/a.tsx', ['src/dev/'])).toBe(true);
    expect(matchesAny('src/devtools/a.tsx', ['src/dev'])).toBe(false);
  });

  test('an include or token pattern that matches nothing is warned about', () => {
    const app = folderWith({ 'src/Screen.tsx': SCREEN, 'drift-scan.config.json': JSON.stringify({ include: ['source/**'], tokens: { css: ['../nope/*.css'] } }) });
    const result = run(app, '.');
    expect(result.err).toContain('include matched no files');
    expect(result.err).toContain('nope/*.css matched no files');
  });

  test('a bare import source covers its subpaths, and ! still leaves one out', () => {
    expect(isSharedSource('@acme/ui/button', ['@acme/ui'])).toBe(true);
    expect(isSharedSource('@acme/uikit', ['@acme/ui'])).toBe(false);
    expect(isSharedSource('@acme/ui/testing/render', ['@acme/ui', '!@acme/ui/testing'])).toBe(false);
  });

  test('a dark-mode block does not replace the light tokens', () => {
    const file = folderWith({ 't.css': ':root { --background: #ffffff; --foreground: #0a0a0a; --primary: #1d4ed8; }\n.dark { --background: #0a0a0a; --foreground: #fafafa; --primary: #fafafa; }\n' });
    expect(themeFromTokens(readTokenFiles([join(file, 't.css')]))).toEqual({ primary: '#1d4ed8', ink: '#0a0a0a', paper: '#ffffff' });
  });

  test('an accent that would not show on the ink or next to the primary is left out', () => {
    const file = folderWith({ 't.css': ':root { --primary: #1d4ed8; --foreground: #0a0a0a; --secondary: #111827; }\n' });
    expect(themeFromTokens(readTokenFiles([join(file, 't.css')]))?.accent).toBeUndefined();
  });
});
