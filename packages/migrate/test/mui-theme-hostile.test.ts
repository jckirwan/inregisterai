import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { draftBrand } from '../src/brand.ts';
import { readMuiThemes, themeSettings } from '../src/mui-theme.ts';

const SRC = resolve(import.meta.dir, '..', 'src', 'mui-theme.ts');

describe('a hostile site source', () => {
  // readObject: skipValue returns true without moving on a `)` or `]` at depth 0, so the outer loop never advances.
  test.each([['createTheme({ a: 1 )'], ['createTheme({ ] })'], ['// createTheme({ palette: x ) })']])('%s does not hang the reader', source => {
    const script = `import { readMuiThemes } from ${JSON.stringify(SRC)}; readMuiThemes('x.ts', ${JSON.stringify(source)}); console.log('done');`;
    const run = Bun.spawnSync(['bun', '-e', script], { timeout: 3000 });
    expect(run.stdout.toString()).toContain('done');
  });

  // Nine constants, each holding the one before twelve times: ten billion values if all were copied.
  const keys = [...'abcdefghijkl'];
  test.each([
    ['spreads', (from: string) => keys.map(key => `${key}: { ...${from} }`)],
    ['names', (from: string) => keys.map(key => `${key}: ${from}`)],
  ])('constants that fan out through %s are given up on, with the reason', (_, entries) => {
    const source = ["const c0 = { x: '#000', y: '#111' };", ...Array.from({ length: 9 }, (_v, i) => `const c${i + 1} = { ${entries(`c${i}`).join(', ')} };`), 'createTheme({ palette: c9 });', 'createTheme({ palette: c9 });'].join('\n');
    const began = performance.now();
    const themes = readMuiThemes('x.ts', source);
    expect(performance.now() - began).toBeLessThan(900);
    expect(themes).toHaveLength(1);
    expect(themes[0]!.values.size).toBe(0);
    expect(themes[0]!.why).toContain('so it was not read');
  });

  // A folder named `x*` puts `*/` in the relative path, which closes the `/* from ... */` comment in brands/draft.css.
  test('a file path cannot close the comment it is written into', () => {
    const file = 'src/x*/}@import url(evil.css);:root{--color-action:red;--z:/theme.ts';
    const [theme] = readMuiThemes(file, "createTheme({ palette: { primary: { main: '#0b57d0' } } })");
    const css = draftBrand(new Map(), [], [], '/', [], themeSettings(theme!), []);
    const outside = css.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(outside).not.toContain('@import');
    expect(outside).not.toContain('{');
  });

  test('a real folder named with `*/` cannot inject into brands/draft.css', async () => {
    const base = mkdtempSync(join(tmpdir(), 'migrate-hostile-'));
    const root = join(base, 'site');
    try {
      const dir = join(root, 'src', 'x*', '}@import url(evil.css);:root{--color-action:red;--z:');
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'theme.ts'), "createTheme({ palette: { primary: { main: '#0b57d0' } } })\n");
      const { draftDefinition, parseFindings } = await import('../src/index.ts');
      const out = join(base, 'out');
      const findings = join(base, 'findings.json');
      writeFileSync(findings, JSON.stringify({ formatVersion: 1, folder: 'app', findings: [] }));
      draftDefinition(parseFindings(readFileSync(findings, 'utf8')), { project: root, out });
      const css = readFileSync(join(out, 'brands', 'draft.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(css).not.toContain('@import');
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });
});
