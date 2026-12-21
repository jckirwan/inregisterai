/**
 * One atoms stylesheet per page (record 0051), as a release ships it: the sheet passes its gate (no @import, document anchors
 * from the closed list each with a `:host` twin, the release written in, under the size budget), the manifest names the script
 * and the sheet as a matched pair by hash, and the brand stylesheet a site generates is fit for a shadow-root part too.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadDefinition } from '@inregister/definition';
import { anchorProblems, withHostTwins } from '../../generate/src/anchors.ts';
import { brandStylesheet } from '../../generate/src/web.ts';
import { STYLESHEET_BUDGET, stylesheetGate } from '../src/css.ts';
import { RELEASE } from '../src/library.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const out = mkdtempSync(join(tmpdir(), 'inregister-one-stylesheet-'));
const release = join(out, 'release');

beforeAll(() => {
  const built = Bun.spawnSync(['bun', 'packages/release/src/cli.ts', release], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  if (!built.success) throw new Error(`${built.stdout.toString()}${built.stderr.toString()}`);
}, 180_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

interface Pair {
  readonly file: string;
  readonly hashed: string;
  readonly sha256: string;
  readonly bytes: number;
}

describe('the atoms stylesheet a release ships', () => {
  test('passes its gate, and carries its release', () => {
    const css = readFileSync(join(release, 'web', 'ir-atoms.css'), 'utf8');
    expect(stylesheetGate(css, RELEASE.version)).toEqual([]);
    expect(css).toMatch(new RegExp(`--ir-release:\\s*"${RELEASE.version.replaceAll('.', '\\.')}"`));
    expect(new TextEncoder().encode(css).length).toBeLessThan(STYLESHEET_BUDGET);
  });

  test('is also written under its old name, web/blocks.css, the same bytes, and the package exports both (0066)', () => {
    const css = readFileSync(join(release, 'web', 'ir-atoms.css'), 'utf8');
    expect(readFileSync(join(release, 'web', 'blocks.css'), 'utf8')).toBe(css);
    const pack = JSON.parse(readFileSync(join(release, 'package.json'), 'utf8')) as { exports: Record<string, unknown> };
    expect(pack.exports['./ir-atoms.css']).toBe('./web/ir-atoms.css');
    expect(pack.exports['./blocks.css']).toBe('./web/blocks.css');
  });

  test('the manifest names the script and the sheet as one pair, each by its hash, and each hashed copy is the same file', () => {
    const manifest = JSON.parse(readFileSync(join(release, 'web', 'manifest.json'), 'utf8')) as { release: string; script: Pair; core: Pair; stylesheet: Pair & { budget: number } };
    expect(manifest.release).toBe(RELEASE.version);
    for (const pair of [manifest.script, manifest.core, manifest.stylesheet]) {
      const content = readFileSync(join(release, pair.file), 'utf8');
      expect(createHash('sha256').update(content).digest('hex')).toBe(pair.sha256);
      expect(pair.hashed).toContain(pair.sha256.slice(0, 10));
      expect(readFileSync(join(release, pair.hashed), 'utf8')).toBe(content);
    }
    expect(manifest.stylesheet.budget).toBe(STYLESHEET_BUDGET);
    const pack = JSON.parse(readFileSync(join(release, 'package.json'), 'utf8')) as { exports: Record<string, unknown> };
    expect(pack.exports['./manifest.json']).toBe('./web/manifest.json');
  });

  test('the runtime in the release is of the same release as the sheet, and leaves development or production to the site\'s bundler', () => {
    const chunks = [...new Bun.Glob('web/chunks/*.js').scanSync(release)].map(file => readFileSync(join(release, file), 'utf8')).join('\n');
    expect(chunks).toContain('inregister.stylesheet');
    expect(chunks).toContain(`"${RELEASE.version}"`);
    expect(chunks).toContain('process.env.NODE_ENV');
    expect(readFileSync(join(release, 'web', 'core.d.ts'), 'utf8')).toContain('core.js');
  });
});

describe('the gate', () => {
  const marked = `@layer inregister { :where(ir-text) { --ir-release: "${RELEASE.version}"; } }`;

  test('refuses an @import, an unknown document anchor, a missing release and a sheet over budget', () => {
    expect(stylesheetGate(`@import "other.css";\n${marked}`, RELEASE.version).join('\n')).toContain('@import');
    expect(stylesheetGate(`${marked}\nhtml.dark ir-text { color: inherit }`, RELEASE.version).join('\n')).toContain('"html.dark", which is not on the closed list');
    expect(stylesheetGate(`${marked}\nbody { margin: 0 }`, RELEASE.version).join('\n')).toContain('no ":host" twin');
    expect(stylesheetGate(':where(ir-text) { color: inherit }', RELEASE.version).join('\n')).toContain('carries the release nowhere');
    expect(stylesheetGate(marked, RELEASE.version, 10).join('\n')).toContain('over its budget of 10');
    expect(stylesheetGate(marked, RELEASE.version)).toEqual([]);
  });

  test('a twin is added for each known anchor, and a rule for the document itself needs none', () => {
    const twinned = withHostTwins(':root { --a: 1 }\nbody > ir-text { --b: 2 }\n[data-brand="a"] { --c: 3 }\n:root:not([data-brand]) { --d: 4 }\nhtml:has(ir-bar) { scroll-padding: 0 }');
    expect(twinned).toContain(':root, :host');
    expect(twinned).toContain('body > ir-text, :host > ir-text');
    expect(twinned).toContain('[data-brand="a"], :host([data-brand="a"])');
    expect(twinned).toContain(':root:not([data-brand]), :host(:not([data-brand]))');
    expect(twinned).toContain('html:has(ir-bar) {');
    expect(anchorProblems(twinned)).toEqual([]);
  });
});

describe('the brand stylesheet a site generates', () => {
  const definition = loadDefinition(join(ROOT, 'definition'));
  const brands = brandStylesheet(definition);

  test('has a :host twin for every document anchor, so a shadow-root part takes its brand, the default one included', () => {
    expect(anchorProblems(brands, 'The brand stylesheet')).toEqual([]);
    expect(brands).toContain(':host(:not([data-brand]))');
  });

  test('carries a mark, and a definition whose brand changes gets another', () => {
    const mark = /--ir-brands:\s*"([^"]*)"/.exec(brands)?.[1];
    expect(mark).toStartWith(definition.manifest.name);
    const a = definition.brands['a'] ?? {};
    const changed = brandStylesheet({ ...definition, brands: { ...definition.brands, a: { ...a, '--space-4': '13px' } } });
    expect(/--ir-brands:\s*"([^"]*)"/.exec(changed)?.[1]).not.toBe(mark);
  });
});
