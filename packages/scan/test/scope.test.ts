import { afterAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EMPTY_CONFIG } from '../src/config.ts';
import type { ResolvedConfig } from '../src/config.ts';
import { globToRegExp, matchesAny } from '../src/glob.ts';
import { scanInDetail } from '../src/scan.ts';

const made: string[] = [];
afterAll(() => {
  for (const folder of made) rmSync(folder, { recursive: true, force: true });
});

function folderWith(files: Readonly<Record<string, string>>): string {
  const folder = mkdtempSync(join(tmpdir(), 'inregister-scope-'));
  made.push(folder);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(folder, name, '..'), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
  return folder;
}

function withConfig(change: Partial<ResolvedConfig>): ResolvedConfig {
  return { ...EMPTY_CONFIG, ...change };
}

const SCREEN = 'export function Screen() {\n  return <main><button>{label}</button></main>;\n}\n';

/** About 80 code words, so two copies are long enough to be compared. */
const BOOTSTRAP = `import { createRoot } from 'react-dom/client';
${Array.from({ length: 12 }, (_, i) => `const part${i} = mountPart(document.getElementById(root${i}), options.part${i});`).join('\n')}
createRoot(document.getElementById(root)).render(app);
`;

describe('globs', () => {
  test('star, double star and question mark', () => {
    expect(globToRegExp('src/*.tsx').test('src/a.tsx')).toBe(true);
    expect(globToRegExp('src/*.tsx').test('src/x/a.tsx')).toBe(false);
    expect(globToRegExp('src/**').test('src/x/y/a.tsx')).toBe(true);
    expect(globToRegExp('**/a.tsx').test('a.tsx')).toBe(true);
    expect(globToRegExp('src/**/a.tsx').test('src/a.tsx')).toBe(true);
    expect(globToRegExp('?.ts').test('a.ts')).toBe(true);
  });

  test('a leading ./ and backslashes match the same files', () => {
    expect(matchesAny('src/dev/a.tsx', ['./src\\dev/**'])).toBe(true);
    expect(matchesAny('src/dev/a.tsx', ['src/other/**'])).toBe(false);
  });
});

describe('scope', () => {
  test('skips tests, stories, mocks, coverage, generated and d.ts files', () => {
    const folder = folderWith({
      'src/Screen.tsx': SCREEN,
      'src/a.test.tsx': SCREEN,
      'src/b.spec.ts': SCREEN,
      'src/b.stories.tsx': SCREEN,
      'src/__mocks__/c.tsx': SCREEN,
      'src/__tests__/c.tsx': SCREEN,
      'src/__fixtures__/c.tsx': SCREEN,
      'coverage/d.js': SCREEN,
      'src/e.d.ts': 'export type A = string;',
      'src/x.generated.ts': SCREEN,
    });
    const detail = scanInDetail(folder, [], { config: EMPTY_CONFIG });
    expect(detail.filesRead).toBe(1);
    expect(detail.counts['hand-rolled-control']).toBe(1);
  });

  test('include and exclude, with ./ and backslashes', () => {
    const folder = folderWith({ 'src/Screen.tsx': SCREEN, 'src/dev/Tool.tsx': SCREEN, 'scripts/x.ts': 'fetch("/a");' });
    expect(scanInDetail(folder, [], { config: withConfig({ exclude: ['./src\\dev/**'] }) }).filesRead).toBe(2);
    expect(scanInDetail(folder, [], { config: withConfig({ include: ['src/**'] }) }).filesRead).toBe(2);
    expect(scanInDetail(folder, [], { config: withConfig({ include: ['src/**'], exclude: ['src/dev/**'] }) }).filesRead).toBe(1);
  });

  test('scaffolds are read but never in likely copies', () => {
    const folder = folderWith({ 'one/bootstrap.tsx': BOOTSTRAP, 'two/bootstrap.tsx': BOOTSTRAP });
    expect(scanInDetail(folder, [], { config: EMPTY_CONFIG }).counts['likely-copy']).toBe(1);
    const detail = scanInDetail(folder, [], { config: withConfig({ scaffolds: ['bootstrap.tsx'] }) });
    expect(detail.counts['likely-copy']).toBe(0);
    expect(detail.filesRead).toBe(2);
  });
});
