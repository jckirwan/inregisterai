/**
 * A site's bundler takes the release apart and puts it together again under names of its own (issue 436). So every browser
 * entry of a real release is bundled as a site does it, with Bun and with Rspack, minified and not, then run under Node with
 * a DOM, where each atom is drawn on a page.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clashingTopLevelNames } from '../src/top-level-names.ts';

const ROOT = join(import.meta.dir, '..', '..', '..');
const out = mkdtempSync(join(tmpdir(), 'inregister-site-bundlers-'));
const release = join(out, 'release');
const web = join(release, 'web');
const apps = join(out, 'apps');
const run = (command: string[], cwd: string = ROOT) => Bun.spawnSync(command, { cwd, stdout: 'pipe', stderr: 'pipe' });
const happyDom = require.resolve('happy-dom', { paths: [join(ROOT, 'packages', 'release')] });
const rspack = require.resolve('@rspack/core', { paths: [join(ROOT, 'apps', 'react-demo')] });
const reactFrom = join(ROOT, 'packages', 'web', 'node_modules');
let names: string[] = [];

/** An app that loads `imports`, then draws a page which holds each block in `blocks`, or every one that was loaded. */
const drawing = (imports: string[], blocks?: string[]): string =>
  [
    "import { drawPage, registeredBlocks } from '../release/web/core.js';",
    ...imports.map(path => `import '../release/web/${path}';`),
    `const blocks = ${blocks === undefined ? '[...registeredBlocks().keys()]' : JSON.stringify(blocks)};`,
    "const page = { name: 'a-page', level: 'page', kind: 'composition', route: '/a', purpose: 'A page.', composition: blocks.map(use => ({ use, props: { name: 'given', open: false } })) };",
    'const { definition } = globalThis;',
    "const target = document.createElement('div');",
    'document.body.append(target);',
    "drawPage(target, { definition: { ...definition, entries: { ...definition.entries, 'a-page': page } }, page: 'a-page' });",
    'const missing = blocks.filter(name => target.querySelector(`ir-${name}`) === null || customElements.get(`ir-${name}`) === undefined);',
    "globalThis.done(missing.length === 0 && blocks.length > 0 ? 'drawn' : `not drawn: ${missing.join(', ')}`);",
    '',
  ].join('\n');

/** A site that has taken every one-letter name for itself, so a bundler has to number most of the locals in the release. */
const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz$_'];
const CROWD = `const ${LETTERS.map((name, at) => `${name} = ${at}`).join(', ')};\nglobalThis.crowd = [${LETTERS.join(', ')}];\n`;

/** Runs each built app under Node, each with a document of its own, and gives what went wrong, by app. */
function problems(built: string): Record<string, string> {
  writeFileSync(
    join(built, 'run.mjs'),
    [
      "import { readFileSync } from 'node:fs';",
      `import { Window } from ${JSON.stringify(happyDom)};`,
      `globalThis.definition = JSON.parse(readFileSync(${JSON.stringify(join(ROOT, 'generated', 'web', 'definition.json'))}, 'utf8'));`,
      'globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };',
      'const said = {};',
      "let now = '';",
      "const failed = error => { said[now] = String(error?.message ?? error); };",
      "process.on('uncaughtException', failed);",
      "process.on('unhandledRejection', failed);",
      `for (const name of ${JSON.stringify(names)}) {`,
      '  now = name;',
      "  said[name] = 'never finished';",
      '  const w = new Window();',
      "  for (const k of ['document', 'HTMLElement', 'customElements', 'CustomEvent', 'Node', 'Element', 'MutationObserver', 'ShadowRoot', 'DocumentFragment', 'SVGElement', 'Event', 'navigator', 'getComputedStyle', 'requestAnimationFrame', 'Comment']) Object.defineProperty(globalThis, k, { value: typeof w[k] === 'function' && /^[a-z]/.test(k) ? w[k].bind(w) : w[k], configurable: true, writable: true });",
      '  globalThis.window = w;',
      '  globalThis.done = result => { said[name] = result; };',
      '  try { await import(`./${name}.js`); await new Promise(next => setTimeout(next, 0)); } catch (error) { failed(error); }',
      '}',
      'console.log(JSON.stringify(said));',
      // The document of a test never lays out, so its timers and frames have nothing left to say.
      'process.exit(0);',
    ].join('\n'),
  );
  const ran = run(['node', join(built, 'run.mjs')]);
  const last = ran.stdout.toString().trim().split('\n').at(-1) ?? '';
  if (!last.startsWith('{')) throw new Error(`The apps did not run.\n${ran.stderr.toString()}`);
  const said = JSON.parse(last) as Record<string, string>;
  expect(Object.keys(said).sort()).toEqual([...names].sort());
  return Object.fromEntries(Object.entries(said).filter(([, result]) => result !== 'drawn'));
}

async function withBun(folder: string, minify: boolean): Promise<Record<string, string>> {
  const outdir = join(out, folder);
  // One build for each app, as a site has one: a name clash needs the whole release in one scope.
  await Promise.all(
    names.map(async name => {
      const built = await Bun.build({ entrypoints: [join(apps, folder === 'bun-crowded' ? `${name}.crowded.js` : `${name}.js`)], outdir, naming: `${name}.js`, target: 'browser', format: 'esm', minify });
      if (!built.success) throw new AggregateError(built.logs, `${name} did not build.`);
    }),
  );
  return problems(outdir);
}

function withRspack(folder: string, minimize: boolean): Record<string, string> {
  const outdir = join(out, folder);
  const config = {
    mode: minimize ? 'production' : 'none',
    context: out,
    target: ['web', 'es2022'],
    entry: Object.fromEntries(names.map(name => [name, join(apps, `${name}.js`)])),
    // A site says where its files are served. The atoms' parts that load on first use are chunks of their own, and with
    // nothing said Rspack looks for the page's script tag, which this document has none of.
    output: { path: outdir, filename: '[name].js', publicPath: '/' },
    // Scope hoisting is on in both, so the release's files share one scope, as they do in a site's production build.
    optimization: { minimize, concatenateModules: true, usedExports: true, providedExports: true, sideEffects: true },
    performance: false,
  };
  const script = join(out, `${folder}.mjs`);
  writeFileSync(
    script,
    [
      `import { rspack } from ${JSON.stringify(rspack)};`,
      `rspack(${JSON.stringify(config)}, (error, stats) => {`,
      "  if (error || stats.hasErrors()) { console.error(error ?? stats.toString({ all: false, errors: true })); process.exitCode = 1; }",
      '});',
    ].join('\n'),
  );
  const built = run(['node', script]);
  if (!built.success) throw new Error(`Rspack did not build.\n${built.stderr.toString()}`);
  return problems(outdir);
}

beforeAll(() => {
  const built = run(['bun', 'packages/release/src/cli.ts', release]);
  if (!built.success) throw new Error(`${built.stdout.toString()}${built.stderr.toString()}`);
  mkdirSync(apps);
  const blocks = readdirSync(join(web, 'blocks')).filter(file => file.endsWith('.js')).map(file => file.slice(0, -3));
  const sources: Record<string, string> = {
    core: drawing(['blocks/heading.js', 'blocks/text.js'], ['heading', 'text']),
    index: drawing(['index.js']),
    react: `import * as adapter from '../release/web/react.js';\nglobalThis.done(['ContractProvider', 'useQuery', 'useName'].every(name => typeof adapter[name] === 'function') ? 'drawn' : 'no adapter');\n`,
    mui: "import { followMuiBrand } from '../release/web/mui.js';\nglobalThis.done(typeof followMuiBrand === 'function' ? 'drawn' : 'no brand');\n",
    editor: "import { createBlockDrawer, valuesHash } from '../release/web/editor.js';\nglobalThis.done(typeof createBlockDrawer === 'function' && valuesHash({ id: 'a', block: 'b', language: 'en' }).length === 64 ? 'drawn' : 'no drawer');\n",
    tools: "import { checkFiles, generateFiles } from '../release/web/tools.js';\nglobalThis.done(typeof checkFiles === 'function' && typeof generateFiles === 'function' ? 'drawn' : 'no tools');\n",
    // A behaviour beside the core, as generate writes them (0225).
    behaviours: drawing(['blocks/heading.js', 'behaviours/disclose.js', 'behaviours/tree-keys.js'], ['heading']),
    ...Object.fromEntries(blocks.map(name => [`block-${name}`, drawing([`blocks/${name}.js`], [name])])),
  };
  names = Object.keys(sources);
  writeFileSync(join(apps, 'crowd.js'), CROWD);
  for (const [name, source] of Object.entries(sources)) {
    writeFileSync(join(apps, `${name}.js`), source);
    writeFileSync(join(apps, `${name}.crowded.js`), `import './crowd.js';\n${source}`);
  }
  // React is the site's own, so the site has it installed.
  mkdirSync(join(out, 'node_modules'));
  for (const name of ['react', 'react-dom']) run(['ln', '-s', join(reactFrom, name), join(out, 'node_modules', name)]);
}, 180_000);
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe("a site's own bundler over the release (issue 436)", () => {
  test('no file has a top-level name that a bundler could number into a local', () => {
    const files = [...new Bun.Glob('**/*.js').scanSync(web)];
    expect(files.length).toBeGreaterThan(50);
    const found = files.map(file => ({ file, names: clashingTopLevelNames(readFileSync(join(web, file), 'utf8')).length })).filter(one => one.names > 0);
    expect(found).toEqual([]);
  }, 60_000);

  test('every browser entry the package names is tried here', () => {
    const { exports } = JSON.parse(readFileSync(join(release, 'package.json'), 'utf8')) as { exports: Record<string, unknown> };
    const code = Object.keys(exports).filter(key => !/\.(css|json)$|^\.\/(server|gateway|draw-worker|draw-block-worker|library|recipes|package)/.test(key)).sort();
    expect(code).toEqual(['.', './behaviours/*', './blocks/*', './core', './editor', './helpers/*', './mui', './react', './tools']);
  });

  test('Bun, not minified', async () => expect(await withBun('bun-plain', false)).toEqual({}), 60_000);
  test('Bun, minified', async () => expect(await withBun('bun-minified', true)).toEqual({}), 60_000);
  test('Bun, in a site that uses every one-letter name itself', async () => expect(await withBun('bun-crowded', false)).toEqual({}), 60_000);
  test('Rspack, not minified', () => expect(withRspack('rspack-plain', false)).toEqual({}), 60_000);
  test('Rspack, minified', () => expect(withRspack('rspack-minified', true)).toEqual({}), 60_000);
});
