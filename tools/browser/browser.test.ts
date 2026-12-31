/**
 * No test or tool may drive a browser from Bun: it hangs at random (see `playwright.ts`). Held by reading the imports of
 * every test and tool, so a new one fails here before it stalls a run.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dir, '..', '..');
const transpiler = new Bun.Transpiler({ loader: 'ts' });

/** What is wrong with a file's imports, or nothing. Type imports cost nothing and are left alone. */
export function fault(code: string): string | undefined {
  const imports = transpiler.scanImports(code).map(one => one.path);
  if (imports.some(path => /^(playwright|playwright-core|@playwright\/[^/]+)($|\/)/.test(path))) {
    return "drives a browser from Bun, which hangs at random. Import `chromium` from tools/browser/playwright.ts instead, and only types from 'playwright' (`import type`).";
  }
  if (imports.some(path => path.endsWith('capture/run.ts')) && !imports.some(path => path.endsWith('tools/browser/product-code.ts'))) {
    return "runs capture, which launches its own browser from Bun and can hang. Add `import '<path>/tools/browser/product-code.ts'`.";
  }
  return undefined;
}

describe('a browser is driven by Node', () => {
  test('a value import is caught, a type import is not', () => {
    expect(fault("import { chromium, type Page } from 'playwright';\nawait chromium.launch();")).toContain('tools/browser/playwright.ts');
    expect(fault("const { webkit } = await import('playwright-core');")).toContain('hangs');
    expect(fault("import { runCapture } from '../src/capture/run.ts';\nrunCapture();")).toContain('product-code.ts');
    expect(fault("import type { Page } from 'playwright';\nimport { chromium } from '../browser/playwright.ts';\nchromium.launch();")).toBeUndefined();
  });

  test('every test and tool keeps to it', () => {
    const files = new Set<string>();
    for (const pattern of ['**/*.test.ts', '{packages,apps}/*/test/**/*.ts', 'tools/**/*.ts']) {
      for (const path of new Bun.Glob(pattern).scanSync({ cwd: root, dot: false })) {
        const parts = path.split('/');
        if (!parts.includes('node_modules') && !parts.includes('out') && !parts.includes('fixtures') && !path.startsWith('tools/browser/')) files.add(path);
      }
    }
    expect(files.size).toBeGreaterThan(100);
    const found = [...files].sort().flatMap(path => {
      const said = fault(readFileSync(join(root, path), 'utf8'));
      return said === undefined ? [] : [`${path} ${said}`];
    });
    expect(found).toEqual([]);
  });
});
