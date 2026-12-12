import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertParses } from '../src/css.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const out = mkdtempSync(join(tmpdir(), 'inregister-release-'));
const run = (command: string[], cwd: string = ROOT) => Bun.spawnSync(command, { cwd, stdout: 'pipe', stderr: 'pipe' });

// Builds a whole release once, then looks at what a site would receive.
beforeAll(() => {
  const built = run(['bun', 'packages/release/src/cli.ts', join(out, 'release')]);
  if (!built.success) throw new Error(`${built.stdout.toString()}${built.stderr.toString()}`);
}, 180_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('a release as a site receives it', () => {
  test('has a stylesheet a site build can parse', () => {
    assertParses(readFileSync(join(out, 'release', 'web', 'blocks.css'), 'utf8'));
  });

  test('has the Tailwind preset, with no brand and no file of the product in it', () => {
    const preset = readFileSync(join(out, 'release', 'web', 'tailwind.css'), 'utf8');
    assertParses(preset, 'The Tailwind preset');
    expect(preset).toContain('@theme inline');
    expect(preset).not.toContain('generated/');
    expect(preset).not.toMatch(/^@import/m);
  });

  test('names a CommonJS file, a module file and the types for the package', () => {
    const pack = JSON.parse(readFileSync(join(out, 'release', 'package.json'), 'utf8')) as { exports: Record<string, { types: string; import: string; require: string }> };
    for (const entry of ['.', './core', './server', './react']) {
      const files = pack.exports[entry];
      for (const field of ['types', 'import', 'require'] as const) expect(existsSync(join(out, 'release', files?.[field] ?? 'missing'))).toBe(true);
    }
  });

  test('loads as CommonJS, so Jest can use it, and registers every block', () => {
    const script = join(out, 'load.cjs');
    const happyDom = require.resolve('happy-dom', { paths: [join(ROOT, 'packages', 'release')] });
    writeFileSync(
      script,
      [
        `const { Window } = require(${JSON.stringify(happyDom)});`,
        'const w = new Window();',
        "for (const k of ['document', 'HTMLElement', 'customElements', 'CustomEvent', 'Node', 'Element', 'MutationObserver', 'ShadowRoot', 'DocumentFragment', 'SVGElement', 'Event']) globalThis[k] = w[k];",
        'globalThis.window = w;',
        `const ir = require(${JSON.stringify(join(out, 'release', 'web', 'index.cjs'))});`,
        "if (typeof ir.IrBlock !== 'function') throw new Error('no IrBlock');",
        "console.log(ir.registeredBlocks().size);",
      ].join('\n'),
    );
    const ran = run(['node', script]);
    expect(ran.stderr.toString()).toBe('');
    expect(Number(ran.stdout.toString().trim())).toBeGreaterThan(50);
  });

  test('ships the React adapter, which uses the site\'s own React and loads as CommonJS (#88)', () => {
    const esm = readFileSync(join(out, 'release', 'web', 'react.js'), 'utf8');
    // React is left out of the build: the site's one copy is the one the hooks use.
    expect(esm).toContain('from"react"');
    expect(esm).not.toContain('react.production');
    const script = join(out, 'react.cjs');
    writeFileSync(script, [`const r = require(${JSON.stringify(join(out, 'release', 'web', 'react.cjs'))});`, "console.log(['ContractProvider', 'useQuery', 'useQueries', 'useName', 'useContract'].filter(name => typeof r[name] !== 'function').join(','));"].join('\n'));
    const ran = Bun.spawnSync(['node', script], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe', env: { ...process.env, NODE_PATH: join(ROOT, 'packages', 'web', 'node_modules') } });
    expect(ran.stderr.toString()).toBe('');
    expect(ran.stdout.toString().trim()).toBe('');
  });

  test('type-checks for a TypeScript site', () => {
    const site = join(out, 'site');
    mkdirSync(site, { recursive: true });
    writeFileSync(
      join(site, 'use.ts'),
      [
        `import { IrBlock, drawPage, type DrawnPage } from '${join(out, 'release', 'web', 'index.js')}';`,
        `import { renderPageToHtml } from '${join(out, 'release', 'web', 'server.js')}';`,
        'export const block: typeof IrBlock = IrBlock;',
        'export const draw: typeof drawPage = drawPage;',
        'export type Drawn = DrawnPage;',
        'export const html: typeof renderPageToHtml = renderPageToHtml;',
        `import { ContractProvider, useQuery, type QueryResult } from '${join(out, 'release', 'web', 'react.js')}';`,
        'export const provider: typeof ContractProvider = ContractProvider;',
        'export function usePlans(): QueryResult { return useQuery("plans.list"); }',
        '',
      ].join('\n'),
    );
    writeFileSync(
      join(site, 'tsconfig.json'),
      JSON.stringify({ extends: join(ROOT, 'tsconfig.base.json'), compilerOptions: { noEmit: true, types: [], skipLibCheck: false, allowImportingTsExtensions: true, baseUrl: site, paths: { react: [join(ROOT, 'packages', 'web', 'node_modules', '@types', 'react')] } }, files: ['use.ts'] }),
    );
    const ran = run([join(ROOT, 'node_modules', '.bin', 'tsc'), '-p', join(site, 'tsconfig.json')]);
    expect(ran.stdout.toString()).toBe('');
    expect(ran.success).toBe(true);
  });
});
