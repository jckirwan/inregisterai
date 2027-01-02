/**
 * One runtime on a page (#125). A site keeps the release in its own folder and names it as `library`, and the same release
 * is also installed as a package, which is where the app imports the core from. The blocks the site's pages use must
 * register with that same core. If they cannot, generate refuses, and a block that registers with a second copy of the
 * runtime says so in the console, once.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { loadDefinition, resolveToken } from '@inregister/definition';
import { RELEASE_VERSION } from '../../web/src/release.ts';
import { leftToDo } from '../../migrate/src/left-to-do.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const SAMPLE = loadDefinition(join(ROOT, 'definition'));
const out = mkdtempSync(join(tmpdir(), 'inregister-one-runtime-'));
const release = join(out, 'release');
const run = (command: string[], cwd: string = ROOT) => Bun.spawnSync(command, { cwd, stdout: 'pipe', stderr: 'pipe' });
const happyDom = require.resolve('happy-dom', { paths: [join(ROOT, 'packages', 'release')] });

function put(path: string, content: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
}

/** A site with the release vendored at `vendor/inregister` and a copy of it installed at `node_modules/@inregister/release`. */
function site(name: string): string {
  const at = join(out, name);
  cpSync(release, join(at, 'vendor', 'inregister'), { recursive: true });
  cpSync(release, join(at, 'node_modules', '@inregister', 'release'), { recursive: true });
  const required = JSON.parse(readFileSync(join(release, 'library', 'brands', 'required.json'), 'utf8')) as string[];
  const a = SAMPLE.brands['a'] ?? {};
  put(join(at, 'definition', 'brands', 'site.css'), required.map(setting => `${setting}: ${resolveToken(setting, a, SAMPLE.sharedTokens) ?? ''};`).join('\n'));
  put(join(at, 'definition', 'inregister.json'), { name: 'A site', brands: ['site'], defaultBrand: 'site', brandNames: { site: 'Site' }, languages: ['en'], defaultLanguage: 'en', rightToLeft: [], targets: ['web'], library: '../vendor/inregister/library' });
  put(join(at, 'definition', 'words', 'en.json'), {});
  put(join(at, 'definition', 'pages', 'press.json'), {
    name: 'press-page',
    level: 'page',
    kind: 'composition',
    route: '/press',
    purpose: 'A page whose content comes from a content system.',
    content: { key: 'press', handedIn: true, shape: { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] } },
    composition: [{ use: 'heading', props: { rank: 1 }, text: { text: { $bind: 'content.title' } } }],
  });
  return at;
}

/** Runs the release's own tool, as a site does, from the site's folder. */
function generate(at: string) {
  return run(['node', join(at, 'vendor', 'inregister', 'cli.mjs'), 'generate', 'definition', join('src', 'inregister')], at);
}

/** Bundles an app the way a site's bundler does, then runs it under Node with a DOM. Gives what it printed. */
async function runApp(at: string, source: string): Promise<{ stdout: string; stderr: string }> {
  put(join(at, 'src', 'app.js'), source);
  const built = await Bun.build({ entrypoints: [join(at, 'src', 'app.js')], outdir: join(at, 'built'), target: 'browser', format: 'esm' });
  if (!built.success) throw new AggregateError(built.logs, 'The app did not build.');
  put(
    join(at, 'built', 'start.mjs'),
    [
      `import { Window } from ${JSON.stringify(happyDom)};`,
      'const w = new Window();',
      "for (const k of ['document', 'HTMLElement', 'customElements', 'CustomEvent', 'Node', 'Element', 'MutationObserver', 'ShadowRoot', 'DocumentFragment', 'SVGElement', 'Event', 'navigator', 'getComputedStyle', 'requestAnimationFrame', 'Comment']) Object.defineProperty(globalThis, k, { value: typeof w[k] === 'function' && /^[a-z]/.test(k) ? w[k].bind(w) : w[k], configurable: true, writable: true });",
      'globalThis.window = w;',
      "await import('./app.js');",
    ].join('\n'),
  );
  const ran = run(['node', join(at, 'built', 'start.mjs')], at);
  return { stdout: ran.stdout.toString().trim(), stderr: ran.stderr.toString() };
}

const APP = [
  "import { registeredBlocks } from '@inregister/release/core';",
  "import './inregister/web/blocks.js';",
  "console.log(registeredBlocks().has('heading'));",
  '',
].join('\n');

beforeAll(() => {
  const built = run(['bun', 'packages/release/src/cli.ts', release]);
  if (!built.success) throw new Error(`${built.stdout.toString()}${built.stderr.toString()}`);
}, 180_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('a site with the release in its own folder and installed as a package (#125)', () => {
  test('the blocks its pages use register with the core the app imports', async () => {
    const at = site('same-version');
    const generated = generate(at);
    expect(generated.stderr.toString()).toBe('');
    expect(generated.exitCode).toBe(0);
    const blocks = readFileSync(join(at, 'src', 'inregister', 'web', 'blocks.js'), 'utf8');
    expect(blocks).toContain("import '@inregister/release/blocks/heading';");
    expect(blocks).toContain(`two copies of ${RELEASE_VERSION}`);
    const app = await runApp(at, APP);
    expect(app.stderr).toBe('');
    expect(app.stdout).toBe('true');
  }, 60_000);

  test('installed as a link to its own folder, the release is one copy, and the blocks register with it', async () => {
    const at = site('linked');
    rmSync(join(at, 'node_modules', '@inregister', 'release'), { recursive: true });
    symlinkSync(join(at, 'vendor', 'inregister'), join(at, 'node_modules', '@inregister', 'release'), 'dir');
    expect(generate(at).exitCode).toBe(0);
    expect(readFileSync(join(at, 'src', 'inregister', 'web', 'blocks.js'), 'utf8')).toContain('the blocks and the core are one copy');
    const app = await runApp(at, APP);
    expect(app.stderr).toBe('');
    expect(app.stdout).toBe('true');
  }, 60_000);

  test('not installed, the blocks come from the library\'s own folder, and the file says to import the core from there too', async () => {
    const at = site('not-installed');
    rmSync(join(at, 'node_modules'), { recursive: true });
    expect(generate(at).exitCode).toBe(0);
    const blocks = readFileSync(join(at, 'src', 'inregister', 'web', 'blocks.js'), 'utf8');
    expect(blocks).toContain("import '../../../vendor/inregister/web/blocks/heading.js';");
    expect(blocks).toContain('../../../vendor/inregister/web/core.js');
    const app = await runApp(at, APP.replace('@inregister/release/core', '../vendor/inregister/web/core.js'));
    expect(app.stderr).toBe('');
    expect(app.stdout).toBe('true');
  }, 60_000);

  test('generate refuses a library whose release is another version than the installed one, and says how to fix it', () => {
    const at = site('other-version');
    const note = join(at, 'vendor', 'inregister', 'library', 'library.json');
    put(note, { ...JSON.parse(readFileSync(note, 'utf8')), version: '0.0.1' });
    const generated = generate(at);
    const said = generated.stderr.toString();
    expect(generated.exitCode).not.toBe(0);
    expect(said).toContain('two copies');
    expect(said).toContain('0.0.1');
    expect(said).toContain(join('node_modules', '@inregister', 'release'));
    expect(said).toContain('"library"');
  });

  test('a block that registers with a second copy of the runtime is reported once in the console, with the fix', async () => {
    const at = site('second-runtime');
    const app = await runApp(
      at,
      [
        "import { registeredBlocks } from '@inregister/release/core';",
        "import '../vendor/inregister/web/blocks/heading.js';",
        "import '../vendor/inregister/web/blocks/text.js';",
        "console.log(registeredBlocks().has('heading'));",
        '',
      ].join('\n'),
    );
    expect(app.stdout).toBe('false');
    expect(app.stderr.match(/second copy of the InRegisterAi runtime/g)?.length).toBe(1);
    expect(app.stderr).toContain('using-in-a-site');
    expect(app.stderr).toContain('node_modules/.vite');
  }, 60_000);
});

describe("a site that registers one atom of its own (issue 351)", () => {
  /** A site with one coded atom of its own, which takes `IrBlock` from the generated `web/release.ts`. */
  function siteWithAtom(name: string): string {
    const at = site(name);
    const manifest = join(at, 'definition', 'inregister.json');
    put(manifest, { ...JSON.parse(readFileSync(manifest, 'utf8')), registerFrom: ['own'] });
    put(join(at, 'definition', 'own', 'stamp.json'), { name: 'stamp', level: 'atom', kind: 'coded', purpose: 'A stamp the site draws itself.', targets: { web: './stamp.ts' } });
    put(join(at, 'definition', 'own', 'stamp.ts'), "import { IrBlock } from '../../src/inregister/web/release';\nexport class IrStamp extends IrBlock {\n  protected update(): void {}\n}\n");
    return at;
  }
  const APP_WITH_ATOM = (core: string): string => [`import { registeredBlocks } from '${core}';`, "import { registerOwnBlocks } from './inregister/web/registered';", 'registerOwnBlocks();', "console.log([...registeredBlocks().keys()].join(','));", ''].join('\n');

  test('its generated registrations load that atom and no other', async () => {
    const at = siteWithAtom('own-atom');
    const generated = generate(at);
    expect(generated.stderr.toString()).toBe('');
    expect(readFileSync(join(at, 'src', 'inregister', 'web', 'release.ts'), 'utf8')).toContain("export * from '@inregister/release/core';");
    const app = await runApp(at, APP_WITH_ATOM('@inregister/release/core'));
    expect(app.stderr).toBe('');
    expect(app.stdout).toBe('stamp');
  }, 60_000);

  test("with no package installed, they reach the same core as the blocks, in the library's own folder", async () => {
    const at = siteWithAtom('own-atom-not-installed');
    rmSync(join(at, 'node_modules'), { recursive: true });
    expect(generate(at).stderr.toString()).toBe('');
    const app = await runApp(at, APP_WITH_ATOM('../vendor/inregister/web/core.js'));
    expect(app.stderr).toBe('');
    expect(app.stdout).toBe('stamp');
  }, 60_000);
});

describe("the example of a site's own atom in the docs (#375)", () => {
  const guide = readFileSync(join(ROOT, 'docs', 'blocks-guide.md'), 'utf8');
  const example = (part: 'card' | 'code' | 'app'): string => new RegExp(`<!-- own-atom:${part} -->\\n\`\`\`\\w+\\n([\\s\\S]*?)\\n\`\`\``).exec(guide)?.[1] ?? '';
  const ROWS = [{ label: 'North', value: 4 }, { label: 'South', value: 2 }];
  /** A site built from the card and the code exactly as the docs write them, with a page that hands the atom its rows. */
  function docsSite(name: string): string {
    const at = site(name);
    const manifest = join(at, 'definition', 'inregister.json');
    put(manifest, { ...JSON.parse(readFileSync(manifest, 'utf8')), registerFrom: ['own'] });
    put(join(at, 'definition', 'own', 'sales-bars.json'), example('card'));
    put(join(at, 'definition', 'own', 'sales-bars', 'web.ts'), example('code'));
    put(join(at, 'definition', 'words', 'en.json'), { 'sales.title': 'Sales' });
    put(join(at, 'definition', 'pages', 'press.json'), {
      name: 'press-page', level: 'page', kind: 'composition', route: '/press', purpose: 'Sales by place.',
      content: { key: 'press', handedIn: true, shape: { type: 'object', properties: { rows: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'number' } }, required: ['label', 'value'] } } }, required: ['rows'] } },
      composition: [{ use: 'sales-bars', props: { rows: { $bind: 'content.rows' } }, text: { label: { $word: 'sales.title' } } }],
    });
    const generated = generate(at);
    expect(generated.stderr.toString()).toBe('');
    expect(generated.exitCode).toBe(0);
    return at;
  }
  const APP_FROM_DOCS = (after: string): string => `${example('app').replaceAll('./src/inregister/', './inregister/')}\n${after}\n`;

  test('the docs write every part of it', () => {
    for (const part of ['card', 'code', 'app'] as const) expect(example(part)).not.toBe('');
  });

  test('generate names a class of the atom that the release has no rule for', () => {
    const at = docsSite('docs-atom-class');
    expect(generate(at).stdout.toString()).not.toContain('no rule for');
    const code = join(at, 'definition', 'own', 'sales-bars', 'web.ts');
    writeFileSync(code, readFileSync(code, 'utf8').replace("const bar = document.createElement('div');", "const bar = document.createElement('div');\n      bar.className = 'ir:block ir:h-[13px] ir:gap-ir-nothing';"));
    const said = generate(at).stdout.toString();
    expect(said).toContain('no rule for');
    expect(said).toContain('ir:gap-ir-nothing, ir:h-[13px].');
  }, 60_000);

  test('builds against a real release, and draws the rows it is handed', async () => {
    const at = docsSite('docs-atom');
    const checked = run(['node', join(at, 'vendor', 'inregister', 'cli.mjs'), 'check', 'definition'], at);
    // The brand here names fonts no asset registers, so only the atom's own rules (IR1xx, IR7xx) are held to nothing.
    expect(checked.stdout.toString()).toContain('0 errors');
    expect(checked.stdout.toString()).not.toMatch(/IR[17]\d\d/);
    const app = await runApp(at, APP_FROM_DOCS([
      "const page = document.createElement('ir-page');",
      "page.setAttribute('page', 'press-page');",
      `page.content = { rows: ${JSON.stringify(ROWS)} };`,
      'document.body.append(page);',
      'await new Promise(done => setTimeout(done, 20));',
      "const chart = page.querySelector('ir-sales-bars');",
      "if (chart === null) console.log(page.outerHTML);",
      'console.log(chart.textContent);',
      "chart.rows = [{ label: 'East', value: 1 }];",
      'console.log(chart.textContent);',
      // A list set on an element that is not defined yet is not lost.
      "const early = document.createElement('ir-late');",
      "early.rows = [{ label: 'West', value: 3 }];",
      "const { registeredBlocks } = await import('@inregister/release/core');",
      "customElements.define('ir-late', class extends registeredBlocks().get('sales-bars') {});",
      'document.body.append(early);',
      'console.log(early.textContent);',
    ].join('\n')));
    expect(app.stderr).toBe('');
    expect(app.stdout.split('\n')).toEqual(['North 4South 2', 'East 1', 'West 3']);
  }, 60_000);

  test("its registrations are safe to import with no DOM, as on a server, and the release's server drawer draws its element", () => {
    const at = docsSite('docs-atom-server');
    put(join(at, 'src', 'server.js'), ["import { registerOwnBlocks } from './inregister/web/registered';", "import '@inregister/release/core';", "import './inregister/web/blocks.js';", "import { definePage, defineBlocks } from '@inregister/release/core';", 'registerOwnBlocks();', 'definePage();', 'defineBlocks();', "console.log('safe');", ''].join('\n'));
    put(join(at, 'src', 'draw.mjs'), ["import { readFileSync } from 'node:fs';", "import { renderPageToHtml } from '@inregister/release/server';", "const definition = JSON.parse(readFileSync(new URL('./inregister/web/definition.json', import.meta.url), 'utf8'));", `console.log(renderPageToHtml({ definition, page: 'press-page', content: { rows: ${JSON.stringify(ROWS)} } }).includes('<ir-sales-bars label="Sales"'));`, ''].join('\n'));
    return (async () => {
      const built = await Bun.build({ entrypoints: [join(at, 'src', 'server.js')], outdir: join(at, 'server-built'), target: 'node', format: 'esm', naming: 'server.mjs' });
      if (!built.success) throw new AggregateError(built.logs, 'The server build failed.');
      const ran = run(['node', join(at, 'server-built', 'server.mjs')], at);
      expect(ran.stderr.toString()).toBe('');
      expect(ran.stdout.toString().trim()).toBe('safe');
      const drawn = run(['node', join(at, 'src', 'draw.mjs')], at);
      expect(drawn.stderr.toString()).toBe('');
      expect(drawn.stdout.toString().trim()).toBe('true');
    })();
  }, 60_000);
});

describe("a site's own atoms in the HTML a release draws on a server (#557)", () => {
  /** Two atoms of the site's own: one that holds others and numbers an id, and one that needs what only a browser has. */
  function ownSite(name: string): string {
    const at = site(name);
    const manifest = join(at, 'definition', 'inregister.json');
    put(manifest, { ...JSON.parse(readFileSync(manifest, 'utf8')), registerFrom: ['own'] });
    put(join(at, 'definition', 'own', 'stamp.json'), { name: 'stamp', level: 'atom', kind: 'coded', purpose: 'A stamp the site draws itself.', props: { rows: { type: 'array', items: { type: 'string' } } }, targets: { web: './stamp.ts' } });
    put(join(at, 'definition', 'own', 'stamp.ts'), [
      "import { IrBlock, reflect } from '../../src/inregister/web/release';",
      'export class IrStamp extends IrBlock {',
      "  static observedAttributes = ['rows'];",
      '  declare rows: readonly string[];',
      '  protected update(): void {',
      "    const line = this.querySelector('p') ?? document.createElement('p');",
      "    line.textContent = Array.isArray(this.rows) ? this.rows.join(' and ') : '';",
      '    if (line.parentElement === null) this.prepend(line);',
      // Drawn before it is on the page, as the product's atoms are, so what it holds is not taken out and put back.
      "    this.dataset.drawnOnPage = String(this.isConnected);",
      '  }',
      '}',
      'reflect(IrStamp);',
    ].join('\n'));
    put(join(at, 'definition', 'own', 'chart.json'), { name: 'chart', level: 'atom', kind: 'coded', purpose: 'A chart on a canvas.', targets: { web: './chart.ts' } });
    put(join(at, 'definition', 'own', 'chart.ts'), "import { IrBlock } from '../../src/inregister/web/release';\nexport class IrChart extends IrBlock {\n  protected update(): void {\n    this.append('half');\n    throw new Error('no canvas here');\n  }\n}\n");
    put(join(at, 'definition', 'pages', 'press.json'), {
      name: 'press-page', level: 'page', kind: 'composition', route: '/press', purpose: 'Own atoms.',
      content: { key: 'press', handedIn: true, shape: { type: 'object', properties: { rows: { type: 'array', items: { type: 'string' } } }, required: ['rows'] } },
      composition: [{ use: 'stamp', props: { rows: { $bind: 'content.rows' } } }, { use: 'chart' }],
    });
    const generated = generate(at);
    expect(generated.stderr.toString()).toBe('');
    return at;
  }
  /** Builds a server file as a site does, then runs it under plain Node. */
  async function serve(at: string, lines: readonly string[]): Promise<{ out: string[]; err: string }> {
    put(join(at, 'src', 'server.ts'), lines.join('\n'));
    const built = await Bun.build({ entrypoints: [join(at, 'src', 'server.ts')], outdir: join(at, 'server-built'), target: 'node', format: 'esm', naming: 'server.mjs' });
    if (!built.success) throw new AggregateError(built.logs, 'The server build failed.');
    const ran = run(['node', join(at, 'server-built', 'server.mjs')], at);
    if (ran.exitCode !== 0) throw new Error(ran.stderr.toString());
    return { out: ran.stdout.toString().trim().split('\n'), err: ran.stderr.toString() };
  }
  const DRAW = [
    "import definition from './inregister/web/definition.json';",
    'const before = Object.getOwnPropertyNames(globalThis).sort().join();',
    'registerOwnBlocks();',
    "const draw = (rows) => renderPageToHtml({ definition, page: 'press-page', content: { rows } });",
    "const one = draw(['a', 'b']);",
    'console.log(one);',
    "draw(['c']);",
    "console.log(draw(['a', 'b']) === one, Object.getOwnPropertyNames(globalThis).sort().join() === before, typeof document);",
  ];

  test('are drawn when the server drawing is imported first, and one that fails is left to the browser', async () => {
    const at = ownSite('own-on-server');
    const { out: said, err } = await serve(at, ["import { renderPageToHtml } from '@inregister/release/server';", "import { registerOwnBlocks } from './inregister/web/registered';", ...DRAW]);
    expect(said[0]).toMatch(/<ir-stamp[^>]*data-drawn-on-page="false"[^>]*><p>a and b<\/p><\/ir-stamp>/);
    expect(said[0]).toMatch(/<ir-chart[^>]*><\/ir-chart>/);
    expect(said[1]).toBe('true true undefined');
    expect(err).not.toContain('second copy');
    expect(err.match(/did not draw "chart".*no canvas here/g)?.length).toBe(1);
  }, 60_000);

  test('are left empty, with the reason, when the core was loaded first', async () => {
    const at = ownSite('own-on-server-late');
    const { out: said, err } = await serve(at, ["import { registerOwnBlocks } from './inregister/web/registered';", "import { renderPageToHtml } from '@inregister/release/server';", ...DRAW]);
    expect(said[0]).toMatch(/<ir-stamp[^>]*><\/ir-stamp>/);
    expect(err).toContain('Import "web/server.js" first.');
    expect(err).not.toContain('second copy');
  }, 60_000);
});

describe('the lines the work list of a migration gives (#375)', () => {
  test('build in a bundle and define the elements', async () => {
    const list = leftToDo({ findings: { folder: 'src', findings: [] }, swapLeft: [], noRule: [], fixLeft: [], held: new Map(), draft: 'inregister', scanned: 'src' });
    const [, load = '', define = ''] = /`(import \{ defineBlocks \} from "@inregister\/release")`, then `(defineBlocks\(\))`/.exec(list) ?? [];
    expect(load).not.toBe('');
    const at = site('work-list');
    const ran = await runApp(at, [`${load};`, 'import "@inregister/release/ir-atoms.css";', `${define};`, "console.log(typeof customElements.get('ir-button'));", ''].join('\n'));
    expect(ran.stderr).toBe('');
    expect(ran.stdout).toBe('function');
  }, 60_000);
});
