import { afterAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const CLI = resolve(import.meta.dir, '..', 'src', 'cli.ts');
const ROOT = resolve(import.meta.dir, '..', '..', '..');
const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function folderWith(files: Readonly<Record<string, string>>): string {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-cli-'));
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

const SCREEN = `import { Button } from '@acme/ui';\nexport function Screen() {\n  return <main><Button>{a}</Button><button>{b}</button></main>;\n}\n`;

describe('cli', () => {
  test('--config wins, then the scanned folder, then the current folder', () => {
    const app = folderWith({ 'src/Screen.tsx': SCREEN, 'drift-scan.config.json': JSON.stringify({ include: ['none/**'] }) });
    const cwd = folderWith({ 'drift-scan.config.json': JSON.stringify({ exclude: ['src/**'] }) });
    const other = folderWith({ 'mine.json': '{}' });
    expect(run(cwd, app).out).toContain('Files read: 0');
    expect(run(cwd, app, '--config', join(other, 'mine.json')).out).toContain('Files read: 1');
    const bare = folderWith({ 'src/Screen.tsx': SCREEN });
    expect(run(cwd, bare).out).toContain('Files read: 0');
  });

  test('no config and no definition uses the generic preset and says how to name a library', () => {
    const app = folderWith({ 'src/Screen.tsx': SCREEN });
    const result = run(app, '.');
    expect(result.code).toBe(0);
    const lines = result.out.split('\n');
    expect(lines[0]).toBe('No shared components are set, so every component counts as the app\'s own. Add drift-scan.config.json to name your component library. See https://www.npmjs.com/package/@inregisterai/scan.');
    expect(lines[1]).toBe('Drift scan of .');
    expect(result.out).toContain('From your component library: 0% of 1 controls and sections on screen');
    expect(result.out).not.toMatch(/InRegister|block|definition/);
    const json = run(app, '.', '--json');
    expect(() => JSON.parse(json.out) as unknown).not.toThrow();
    expect(json.err).toContain('No shared components are set');
  });

  test('a config naming the library counts it as shared and names it in advice', () => {
    const app = folderWith({ 'src/Screen.tsx': SCREEN, 'drift-scan.config.json': JSON.stringify({ shared: { importSources: ['@acme/ui'] } }) });
    const result = run(app, '.');
    expect(result.out).not.toContain('No shared components are set');
    expect(result.out).toContain('From your component library: 50% of 2 controls and sections on screen');
  });

  test('a bad config exits 2 and names the key', () => {
    const app = folderWith({ 'src/Screen.tsx': SCREEN, 'drift-scan.config.json': JSON.stringify({ copies: { threshold: 'high' } }) });
    const result = run(app, '.');
    expect(result.code).toBe(2);
    expect(result.err).toContain('copies.threshold');
  });

  test('--preset and --copy-threshold override, and a bad threshold exits 2', () => {
    const result = run(ROOT, 'apps/messy-app', '--preset', 'generic-react', '--copy-threshold', '0.99');
    expect(result.out.split('\n')).toContain('Drift scan of apps/messy-app');
    expect(result.out).toMatch(/ {5}0 {2}Likely copies/);
    expect(run(ROOT, 'apps/messy-app', '--copy-threshold', 'lots').code).toBe(2);
    expect(run(ROOT, 'apps/messy-app', '--preset', 'angular').code).toBe(2);
  });

  test('the generic report is plain, credits the scanner and is drawn in the codebase brand', () => {
    const app = folderWith({
      'src/Screen.tsx': SCREEN,
      'theme/tokens.css': ':root { --color-primary: #0f766e; --color-foreground: #0b1320; --font-sans: "Inter", sans-serif; }\n',
      'drift-scan.config.json': JSON.stringify({ tokens: { css: ['theme/*.css'] } }),
    });
    const file = join(app, 'out', 'report.html');
    expect(run(app, '.', '--report', file).code).toBe(0);
    const html = readFileSync(file, 'utf8');
    expect(html).toContain('<title>Health report: . | Drift scan</title>');
    expect(html).not.toContain('InRegister<b>Ai</b>');
    expect(html).not.toContain('Assertive Interfaces');
    expect(html).toContain('Made with the <a href="https://www.inregisterai.dev">InRegisterAi scanner</a>.');
    expect(html).toContain('--cobalt:#0f766e;');
    expect(html).toContain('--ink:#0b1320;');
    expect(html).toContain('--body:"Inter", sans-serif;');
    expect(html).toContain('comes from <em>your component library</em>');
  });
});

describe('the report by default', () => {
  test('a plain scan writes drift-scan/index.html in the current folder and says where', () => {
    const app = folderWith({ 'src/Screen.tsx': SCREEN });
    const result = run(app, 'src');
    expect(result.code).toBe(0);
    expect(existsSync(join(app, 'drift-scan', 'index.html'))).toBe(true);
    expect(readFileSync(join(app, 'drift-scan', 'index.html'), 'utf8')).toStartWith('<!DOCTYPE html>');
    expect(result.out).toContain('Health report written to drift-scan/index.html. Open it in a browser.');
  });

  test('a plain scan also writes findings.json and findings.md for scripts and AI tools', () => {
    const app = folderWith({ 'src/Screen.tsx': SCREEN });
    const result = run(app, 'src');
    expect(result.out).toContain('For scripts and AI tools: drift-scan/findings.json and drift-scan/findings.md.');
    const json = JSON.parse(readFileSync(join(app, 'drift-scan', 'findings.json'), 'utf8')) as Record<string, unknown>;
    expect(json['formatVersion']).toBe(1);
    expect(json).toEqual(JSON.parse(run(app, 'src', '--json').out) as Record<string, unknown>);
    const md = readFileSync(join(app, 'drift-scan', 'findings.md'), 'utf8');
    expect(md).toStartWith('# Drift scan of src\n');
    expect(md).toContain('## How to use this file');
    expect(md).toContain('| Controls built by hand | 1 |');
    expect(md).toContain('### Screen.tsx');
    expect(md).toMatch(/- Line 3, hand-rolled-control: A button built by hand: <button>\.\n  Instead: /);
    expect(md).not.toMatch(/InRegister/);
  });

  test('--report and --no-report write no findings files', () => {
    const app = folderWith({ 'src/Screen.tsx': SCREEN });
    run(app, 'src', '--report', 'mine.html');
    expect(existsSync(join(app, 'drift-scan'))).toBe(false);
  });

  test('--no-report writes nothing', () => {
    const app = folderWith({ 'src/Screen.tsx': SCREEN });
    expect(run(app, 'src', '--no-report').code).toBe(0);
    expect(existsSync(join(app, 'drift-scan'))).toBe(false);
  });

  test('--json writes no report unless one is asked for', () => {
    const app = folderWith({ 'src/Screen.tsx': SCREEN });
    expect(run(app, 'src', '--json').code).toBe(0);
    expect(existsSync(join(app, 'drift-scan'))).toBe(false);
    expect(run(app, 'src', '--json', '--report', 'out.html').code).toBe(0);
    expect(existsSync(join(app, 'out.html'))).toBe(true);
  });

  test('--report and --no-report together is a mistake', () => {
    const app = folderWith({ 'src/Screen.tsx': SCREEN });
    expect(run(app, 'src', '--report', 'x.html', '--no-report').code).toBe(2);
  });
});
