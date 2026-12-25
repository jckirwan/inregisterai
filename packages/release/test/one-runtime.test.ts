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
      "for (const k of ['document', 'HTMLElement', 'customElements', 'CustomEvent', 'Node', 'Element', 'MutationObserver', 'ShadowRoot', 'DocumentFragment', 'SVGElement', 'Event']) globalThis[k] = w[k];",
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
