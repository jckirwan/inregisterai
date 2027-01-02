import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import postcss from 'postcss';
import { loadDefinition } from '@inregister/definition';
import { ownerCode } from '../../generate/src/web.ts';
import { assertParses } from '../src/css.ts';
import { reservedPrivateNames } from '../src/private-names.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const out = mkdtempSync(join(tmpdir(), 'inregister-release-'));
const run = (command: string[], cwd: string = ROOT) => Bun.spawnSync(command, { cwd, stdout: 'pipe', stderr: 'pipe' });
let said = '';

// Builds a whole release once, then looks at what a site would receive.
beforeAll(() => {
  const built = run(['bun', 'packages/release/src/cli.ts', join(out, 'release')]);
  if (!built.success) throw new Error(`${built.stdout.toString()}${built.stderr.toString()}`);
  said = built.stdout.toString();
}, 180_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('a release as a site receives it', () => {
  test('the builder counts atoms, which is what a release ships (0066, #298)', () => {
    expect(said).toMatch(/with \d+ atoms\.\n?$/);
    const pack = JSON.parse(readFileSync(join(out, 'release', 'package.json'), 'utf8')) as { description: string };
    expect(pack.description).toBe('InRegisterAi: the web runtime, the atoms, and the check, as one release.');
    expect(readFileSync(join(out, 'release', 'web', 'tailwind.css'), 'utf8')).toStartWith(`/* InRegisterAi `);
    expect(readFileSync(join(out, 'release', 'web', 'tailwind.css'), 'utf8').split('\n')[0]).toContain("the atoms' Tailwind v4 preset");
  });

  test('holds no private key in any file', () => {
    const release = join(out, 'release');
    const files = [...new Bun.Glob('**/*').scanSync(release)];
    expect(files.length).toBeGreaterThan(100);
    expect(files.filter(file => readFileSync(join(release, file), 'utf8').includes('PRIVATE KEY'))).toEqual([]);
  });

  test('the small files every page loads are one file, and no file asks for one that is not there (0282)', () => {
    const web = join(out, 'release', 'web');
    const reader = new Bun.Transpiler({ loader: 'js' });
    const asks = (file: string) => reader.scanImports(readFileSync(join(web, file), 'utf8')).filter(one => one.path.startsWith('.')).map(one => ({ path: join(file, '..', one.path), kind: one.kind }));
    const files = [...new Bun.Glob('{*,blocks/*,behaviours/*,helpers/*,chunks/*}.js').scanSync(web)];
    const missing = files.flatMap(file => asks(file).filter(one => /chunks\//.test(one.path) && !existsSync(join(web, one.path))).map(one => `${file} asks for ${one.path}`));
    expect(missing).toEqual([]);
    const loaded = new Set<string>();
    const load = (file: string): void => {
      if (loaded.has(file)) return;
      loaded.add(file);
      for (const one of asks(file)) if (one.kind === 'import-statement') load(one.path);
    };
    load('core.js');
    // What `mui.js` and the helpers load stays apart, since those load with no browser.
    expect(loaded.size).toBeLessThan(16);
  });

  test('has a stylesheet a site build can parse', () => {
    assertParses(readFileSync(join(out, 'release', 'web', 'ir-atoms.css'), 'utf8'));
  });

  test('declares no brand setting, so every block reads the brand and not a default of its own (#124)', () => {
    // A theme name declared in ir-atoms.css lands on every block, under the brand's setting of the same name, and wins.
    const whole = readFileSync(join(out, 'release', 'web', 'ir-atoms.css'), 'utf8');
    // A dark area, a field's look, a tick's tone, a tinted wash and a code that is off point settings somewhere else on purpose, for what is in them
    // (#530). Each is a class or a mark an atom has only when a page asks for it, so those rules alone are set aside, by name.
    // The class's own declarations only: what is folded inside its rule (`&:hover`) is still read.
    // The same for a chosen tone, a light scrim, quiet words given the text's colour, a menu bar's heading, a switch in a tone or
    // with words in its track, and a tick in a set that is off.
    const HANDS_ON = /^(?:\.ir\\:ir-(?:area|inverse|filled|look-(?:outlined|filled|underlined|bare)|tick-toned|chosen-toned|scrim-light)|\.ir\\:\\\[--color-muted\\:var\\\(--ir-wash-words\\\)\\\]|\[data-ir-code\]>\.ir\\:border-dashed)$/;
    // A section's arrow that turns another way, the words of a wrong field in the field's own tone, and tabs with no rail are asked for too.
    const SCRIM = /(?:^| )ir-stack\[scrimstrength=(?:soft|strong)\]\[wash=scrim\](?::|$)/;
    // Segments in the page's own fill, which a row asks for: the chosen one then takes the page's words, or the tone's.
    const SEGMENTS = /^\.ir\\:ir-segments-surface\.ir\\:ir-segments(?: |\.ir\\:ir-chosen-toned )/;
    const NAMED = new Set([
      '.ir\\:\\[--color-muted\\:var\\(--color-text\\)\\]',
      '.ir\\:open\\:\\[--color-muted\\:var\\(--color-text\\)\\]:is([open],:popover-open,:open)',
      '.ir\\:data-open\\:\\[--color-muted\\:var\\(--color-text\\)\\][data-open]',
      ':where(.ir\\:group):is([open],:popover-open,:open) .ir\\:group-open\\:\\[--color-muted\\:var\\(--color-text\\)\\]',
      ':where(.ir\\:group)[data-open] .ir\\:group-data-open\\:\\[--color-muted\\:var\\(--color-text\\)\\]',
      '[role=menubar] .ir-emphasis-text',
      '.ir-tag-ended .ir-emphasis-text',
      'input[data-ir-invalid-tone=danger][aria-invalid=true]',
      '.ir-railthickness-none.ir-railthickness-none',
      '.ir\\:\\[--disclosure-arrow-turn\\:0deg\\]',
      '.ir\\:\\[--disclosure-arrow-turn\\:-90deg\\]',
      '.ir\\:\\[--disclosure-arrow-open-turn\\:0deg\\]',
      '.ir\\:\\[--disclosure-arrow-open-turn\\:180deg\\]',
      '.ir\\:ir-switch.ir\\:ir-switch-tone',
      '[data-ir-switchtrack][style*=--ir-words]',
      'ir-field-group[disabled=true] .ir\\:ir-tick-drawn[data-ir-disabled]:is(:checked,[type=checkbox]:indeterminate)',
    ]);
    const sheet = postcss.parse(whole);
    // A rule folded inside its neighbour's says `&` for that one's selector.
    const selectorOf = (rule: postcss.Rule): string => (rule.parent?.type === 'rule' && rule.selector.startsWith('&') ? `${selectorOf(rule.parent as postcss.Rule)}${rule.selector.slice(1)}` : rule.selector);
    let aside = 0;
    sheet.walkRules(rule => {
      const selector = selectorOf(rule);
      // Rules that say the same are written as one, with a list of selectors.
      if (!SEGMENTS.test(selector) && !postcss.list.comma(selector).every(one => HANDS_ON.test(one) || NAMED.has(one) || SCRIM.test(one))) return;
      aside += 1;
      for (const node of [...rule.nodes]) if (node.type === 'decl') node.remove();
    });
    expect(aside).toBe(31);
    const css = sheet.toString();
    const definition = loadDefinition(join(ROOT, 'definition'));
    const settings = new Set([...Object.keys(definition.sharedTokens), ...Object.values(definition.brands).flatMap(tokens => Object.keys(tokens))]);
    // What a chosen control holds is handed the colour the control had, unless the brand gives a chosen one (#360): the value ends
    // in that same setting, kept under a name only the sheet says, which a release writes short. Unsetting the chosen colours, in a
    // panel with its own pair, sets no look either.
    const keeps = new Map([...whole.matchAll(/(--ir_\w+)\s*:\s*var\((--[\w-]+)/g)].map(([, short = '', name = '']) => [short, name]));
    // A field's own text colour is let go of there, so a field in a chosen control takes the chosen words too.
    const handsOn = (name: string, value: string): boolean =>
      (name === '--field-text' && value === 'initial') ||
      keeps.get(/^var\(--(?:chosen-text|ir-chosen-fill),\s*var\((--ir_\w+)\)\)$/.exec(value)?.[1] ?? '') === name || ((name.startsWith('--chosen-') || ['--toggle-surface', '--tab-selected-surface', '--table-head-surface', '--card-hover-surface'].includes(name)) && value === 'initial');
    const declared = [...css.matchAll(/(?:^|[;{\s])(--[\w-]+)\s*:\s*([^;}]*)/g)].filter(match => !handsOn(match[1] ?? '', (match[2] ?? '').trim())).map(match => match[1] ?? '');
    expect(settings.size).toBeGreaterThan(100);
    expect(settings.has('--leading-tight')).toBe(true);
    expect([...new Set(declared.filter(name => settings.has(name)))]).toEqual([]);
  });

  test('its tool writes an owner\'s code under plain Node, the same as here (#556)', () => {
    const made = run(['node', join(out, 'release', 'cli.mjs'), 'generate', join(ROOT, 'definition'), join(out, 'by-node')]);
    expect(made.exitCode).toBe(0);
    expect(made.stdout.toString()).not.toContain('was left out');
    const code = ownerCode(loadDefinition(join(ROOT, 'definition')), 'signup');
    expect(code).toContain('export function activate');
    expect(readFileSync(join(out, 'by-node', 'web', 'owners', 'signup.js'), 'utf8')).toBe(code ?? '');
    expect(readFileSync(join(out, 'by-node', 'web', 'owners.ts'), 'utf8')).toContain('"signup": "/owners/signup.js"');
  });

  test('has the Tailwind preset, with no brand and no file of the product in it', () => {
    const preset = readFileSync(join(out, 'release', 'web', 'tailwind.css'), 'utf8');
    assertParses(preset, 'The Tailwind preset');
    expect(preset).toContain('@theme inline');
    expect(preset).not.toContain('generated/');
    expect(preset).not.toMatch(/^@import/m);
  });

  test('names a CommonJS file, a module file and the types of each for the package', () => {
    type Condition = { types: string; default: string };
    const pack = JSON.parse(readFileSync(join(out, 'release', 'package.json'), 'utf8')) as { exports: Record<string, { import: Condition; require: Condition }> };
    for (const entry of ['.', './core', './server', './react', './mui']) {
      for (const kind of ['import', 'require'] as const) {
        for (const field of ['types', 'default'] as const) expect(existsSync(join(out, 'release', pack.exports[entry]?.[kind][field] ?? 'missing'))).toBe(true);
      }
    }
  });

  test('has no private member named #_, which Next.js refuses in a class with a static field', () => {
    const web = join(out, 'release', 'web');
    const files = [...new Bun.Glob('**/*.{js,cjs}').scanSync(web)];
    expect(files.length).toBeGreaterThan(50);
    for (const file of files) expect({ file, at: reservedPrivateNames(readFileSync(join(web, file), 'utf8'), file) }).toEqual({ file, at: [] });
  });

  test('web/server.js leaves globalThis alone under real Node: import, draw, draw again (#255)', () => {
    const ran = run(['node', join(ROOT, 'packages', 'web', 'test', 'dom', 'scoped-probe.mjs'), join(out, 'release', 'web', 'server.js'), join(ROOT, 'generated', 'web', 'definition.json')]);
    // The sample's own pages may warn about their layout; nothing may throw.
    expect(ran.stderr.toString()).not.toMatch(/Error|is not defined/);
    const lines = ran.stdout.toString().trim().split('\n');
    expect(JSON.parse(lines[lines.length - 1] ?? '{}')).toEqual({ errors: [], drawnPages: true, afterTurns: true, hadWindow: 'undefined', afterImport: true, afterRegister: true, afterRender: true, windowAfter: 'undefined', drewFields: true, repeatable: true, otherDiffers: true });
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

  test('carries the pieces code a site needs, so nothing names a package of this repository (0124)', () => {
    const script = join(out, 'pieces.cjs');
    writeFileSync(script, [`const r = require(${JSON.stringify(join(out, 'release', 'web', 'core.cjs'))});`, "console.log(typeof r.followDefinition);"].join('\n'));
    const ran = Bun.spawnSync(['node', script], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
    expect(ran.stdout.toString().trim()).toBe('function');
    for (const folder of ['types', 'types-cjs']) {
      const base = join(out, 'release', 'web', folder);
      for (const file of new Bun.Glob('**/*.d.*ts').scanSync(base)) expect(readFileSync(join(base, file), 'utf8')).not.toContain("'@inregister/definition");
    }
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

  // A site keeps the release in its own folder, or installs it as a package. Either way its types resolve under each
  // common module setting, from a module file and from a CommonJS file.
  for (const resolution of ['node10', 'node16', 'nodenext', 'bundler'] as const) {
    test(`type-checks under moduleResolution ${resolution}`, () => {
      const site = join(out, `site-${resolution}`);
      mkdirSync(join(site, 'node_modules'), { recursive: true });
      symlinkSync(join(out, 'release'), join(site, 'node_modules', 'inregister'), 'dir');
      const lines = (core: string, server: string): string =>
        [
          "import { IrBlock, type DrawnPage } from 'inregister';",
          "import { followDefinition, followRegistry, type LiveApp, type WebDefinition } from 'inregister/core';",
          "import { renderPageToHtml } from 'inregister/server';",
          `import { drawPage } from '${core}';`,
          `import { renderPageToHtml as html } from '${server}';`,
          'export const used = [IrBlock, followRegistry, renderPageToHtml, drawPage, html];',
          // What a site hands `followDefinition` and gets back names types from the definition's pieces (0124).
          "export const follow = (built: WebDefinition, apps: LiveApp[]) => followDefinition('https://registry.example', { built, onApp: app => apps.push(app) });",
          'export type Hashes = NonNullable<WebDefinition["index"]>["pieces"];',
          'export type Drawn = DrawnPage;',
          '',
        ].join('\n');
      writeFileSync(join(site, 'module.mts'), lines(join(out, 'release', 'web', 'core.js'), join(out, 'release', 'web', 'server.js')));
      writeFileSync(join(site, 'common.cts'), lines(join(out, 'release', 'web', 'core.cjs'), join(out, 'release', 'web', 'server.cjs')));
      const module = resolution === 'bundler' ? 'esnext' : resolution === 'node10' ? 'commonjs' : resolution;
      writeFileSync(
        join(site, 'tsconfig.json'),
        JSON.stringify({
          compilerOptions: { noEmit: true, strict: true, skipLibCheck: false, types: [], target: 'es2022', lib: ['es2022', 'dom', 'dom.iterable'], module, moduleResolution: resolution },
          files: ['module.mts', 'common.cts'],
        }),
      );
      const ran = run([join(ROOT, 'node_modules', '.bin', 'tsc'), '-p', join(site, 'tsconfig.json')]);
      expect(ran.stdout.toString()).toBe('');
      expect(ran.success).toBe(true);
    });
  }
});
