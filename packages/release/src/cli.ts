/**
 * `bun run release [outDir]`: writes a self-contained release of the product, by default to `dist/release`.
 *
 * A site uses the release without the product's source, its Tailwind setup, or bun:
 *
 *   web/index.js     the web runtime and every product block, as one ES module, with no definition of its own
 *   web/ir-atoms.css the atoms' stylesheet as plain CSS, with no brand in it, held to its gate (record 0051). Named so by
 *                    record 0066; web/blocks.css, its old name, holds the same bytes for this release
 *   web/manifest.json the script and the stylesheet as a matched pair, each with its hash and a copy named by it
 *   web/tailwind.css the same look as a Tailwind v4 preset, for a site's own coded blocks
 *   web/react.js     the React adapter (`ContractProvider`, `useQuery`, `useQueries`, `usePageData`, `useName`), with React left to the site
 *   web/mui.js       the brand over a site's MUI theme (0099), with MUI left to the site
 *   web/editor.js    draws a block to HTML in a browser, for an editor that saves it (0170), in a worker: web/draw-block-worker.js
 *   web/gateway.js   the gateway a site's own server mounts (0060), for Node only: ES module, CommonJS and types. In no browser entry
 *   cli.mjs          check, generate and find, for plain Node
 *   library/         the cards and settings a definition built on the release reads
 *   package.json, README.md
 *
 * The sample definition must pass the check first. A release is never made from a definition that fails.
 */
import './steady-bun.ts';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { HELPER_FILES, elementExport, loadDefinition } from '@inregister/definition';
import { check, formatReport, summarize } from '../../check/src/index.ts';
import { createHash } from 'node:crypto';
import type { BunPlugin } from 'bun';
import { STYLESHEET_BUDGET, blocksStylesheet, stylesheetGate, tailwindPreset } from './css.ts';
import { OLD_STYLESHEET_FILE, RELEASE, STYLESHEET_FILE, libraryFiles, productBlocks } from './library.ts';
import { holdFolder } from './hold-folder.ts';
import { renameReservedPrivateNames } from './private-names.ts';
import { readme } from './readme.ts';
import { joinCoreChunks, refuseCircles } from './join-chunks.ts';
import { copyRecipes } from './recipes.ts';
import { keepTopLevelNamesApart } from './top-level-names.ts';
import { inBrowser } from './in-browser/plugin.ts';
import { noTestKey } from './no-test-key.ts';
import { workerStandIns } from './worker-stand-ins.ts';

const ROOT = resolve(import.meta.dir, '..', '..', '..');
const WEB_SOURCE = join(ROOT, 'packages', 'web', 'src');
const out = resolve(ROOT, process.argv[2] ?? join('dist', 'release'));

function write(path: string, content: string | Uint8Array): void {
  const target = join(out, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}

const definition = loadDefinition(join(ROOT, 'definition'));
const problems = check(definition);
if (!summarize(problems).passed) {
  console.error(formatReport(problems));
  console.error('\nNo release was made: the definition does not pass the check.');
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// 1. The library: the cards and settings a definition built on the release reads.
const styles = readFileSync(join(WEB_SOURCE, 'styles.css'), 'utf8');
for (const file of libraryFiles(definition, styles)) write(file.path, file.content);

// The recipes (0062) are not in the library: they are plain definitions a site registers from, `registerFrom: ["<release>/recipes/<name>/blocks"]`.
// Their pictures and tests stay in the source; the release carries the cards, the notes and the code of api and sign-in recipes.
if (existsSync(join(ROOT, 'recipes'))) copyRecipes(join(ROOT, 'recipes'), join(out, 'recipes'));

// 2. The web runtime, split so a site loads only the blocks its pages use:
//    web/core.js           everything the web offers except the sample definition, with no blocks
//    web/blocks/<name>.js  one block each. Importing it registers the block (and the blocks its code makes)
//    web/index.js          the core, every block and the common behaviours, for a site that does not use generate's list
// They are built together, so they share one copy of the core and one list of registrations.
const entryDir = join(ROOT, 'generated', 'release', 'entries');
// The entries' place shows in the release (its types sit under it), so it is one fixed folder. Two builds at once, such as
// two test runs, would write over each other there: a build waits until the one before it has finished with the folder.
holdFolder(entryDir);
rmSync(entryDir, { recursive: true, force: true });
mkdirSync(join(entryDir, 'blocks'), { recursive: true });
const from = (at: string, path: string): string => {
  const relativePath = relative(at, path).split('\\').join('/');
  return relativePath.startsWith('.') ? relativePath : `./${relativePath}`;
};
const REGISTER = join(WEB_SOURCE, 'blocks', 'register.ts');
const NOTE = '// Written by the release builder. Do not edit.';
const blocks = productBlocks(definition);
const names = new Set(blocks.map(card => card.name));
// The base's behaviours, one module each, as the blocks are (0225).
const behaviours = Object.values(definition.behaviours ?? {})
  .filter(card => /(^|[\\/])behaviours[\\/]/.test(card.file) && !card.file.startsWith('..'))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));
const BEHAVIOUR = join(WEB_SOURCE, 'behaviours', 'behaviour.ts');
const LAZY_BASE = join(entryDir, 'behaviours-base.ts');
mkdirSync(join(entryDir, 'behaviours'), { recursive: true });
for (const card of behaviours) {
  const at = join(entryDir, 'behaviours');
  writeFileSync(
    join(at, `${card.name}.ts`),
    [NOTE, `import { behaviour } from '${from(at, join(WEB_SOURCE, 'behaviours', `${card.name}.ts`))}';`, "import { keepBase } from '../behaviours-base.ts';", 'keepBase(behaviour);', ''].join('\n'),
  );
}
// What stands for the web's behaviours/base.ts in the split build: none is registered with the core, and each can be loaded.
writeFileSync(
  LAZY_BASE,
  [
    NOTE,
    `import { behaviourLoaders, registerBehaviour, type Behaviour } from '${from(entryDir, BEHAVIOUR)}';`,
    '/** The base behaviours loaded so far. */',
    'export const BASE_BEHAVIOURS: Behaviour[] = [];',
    'export function registerBaseBehaviours(): void {}',
    'export function keepBase(behaviour: Behaviour): void {',
    '  registerBehaviour(behaviour);',
    '  if (!BASE_BEHAVIOURS.includes(behaviour)) BASE_BEHAVIOURS.push(behaviour);',
    '}',
    'behaviourLoaders({',
    ...behaviours.map(card => `  '${card.name}': () => import('./behaviours/${card.name}.ts'),`),
    '});',
    '',
  ].join('\n'),
);
// The helpers only some pages use, a file for each kind (0284), and what stands for the web's helpers/seldom.ts in the split build.
const SELDOM = join(WEB_SOURCE, 'helpers', 'seldom.ts');
const LAZY_SELDOM = join(entryDir, 'helpers-seldom.ts');
const helperFiles = Object.keys(HELPER_FILES);
mkdirSync(join(entryDir, 'helpers'), { recursive: true });
for (const file of helperFiles) {
  const at = join(entryDir, 'helpers');
  writeFileSync(join(at, `${file}.ts`), [NOTE, `import { HELPERS } from '${from(at, join(WEB_SOURCE, 'helpers', `${file}.ts`))}';`, "import { keepHelpers } from '../helpers-seldom.ts';", `keepHelpers('${file}', HELPERS);`, ''].join('\n'));
}
writeFileSync(
  LAZY_SELDOM,
  [
    NOTE,
    '/** Every helper that is here: the core adds its own, and each file its own as it is loaded. */',
    'export const SELDOM: Record<string, unknown> = {};',
    'const files: Record<string, readonly [names: string, load: () => Promise<unknown>]> = {',
    ...helperFiles.map(file => `  ${file}: ['${HELPER_FILES[file]?.join(' ')}', () => import('./helpers/${file}.ts')],`),
    '};',
    'const loading = new Map<string, Promise<boolean>>();',
    'export function keepHelpers(file: string, helpers: Readonly<Record<string, unknown>>): void {',
    '  Object.assign(SELDOM, helpers);',
    '  delete files[file];',
    '}',
    'function load(file: string, get: () => Promise<unknown>): Promise<boolean> {',
    '  let asked = loading.get(file);',
    '  if (asked === undefined) {',
    '    asked = get().then(',
    '      () => true,',
    '      (error: unknown) => {',
    "        console.error('InRegisterAi: a file of helpers did not load, so they give nothing.', error);",
    '        delete files[file];',
    '        return false;',
    '      },',
    '    );',
    '    loading.set(file, asked);',
    '  }',
    '  return asked;',
    '}',
    'export function askHelpers(names: Iterable<string>): Promise<boolean> | undefined {',
    '  if (Object.keys(files).length === 0) return undefined;',
    '  const found = new Set<Promise<boolean>>();',
    "  for (const name of names) for (const [file, [held, get]] of Object.entries(files)) if (held.split(' ').includes(name)) found.add(load(file, get));",
    '  return found.size === 0 ? undefined : Promise.all(found).then(came => came.includes(true));',
    '}',
    '',
  ].join('\n'),
);
/** Only for the split build: the CommonJS files and the server's are one piece each, and register every behaviour at once. */
const lazyBehaviours: BunPlugin = {
  name: 'lazy-behaviours',
  setup(build) {
    build.onResolve({ filter: /(^|\/|\\)seldom\.ts$/ }, args => (resolve(dirname(args.importer), args.path) === SELDOM ? { path: LAZY_SELDOM } : undefined));
    build.onResolve({ filter: /(^|\/|\\)base\.ts$/ }, args => (resolve(dirname(args.importer), args.path) === join(WEB_SOURCE, 'behaviours', 'base.ts') ? { path: LAZY_BASE } : undefined));
  },
};
writeFileSync(
  join(entryDir, 'core.ts'),
  [
    NOTE,
    `export * from '${from(entryDir, join(WEB_SOURCE, 'public.ts'))}';`,
    '// A site that registers its own coded blocks needs this: the file its generate writes calls it, and nothing else should.',
    `export { register } from '${from(entryDir, REGISTER)}';`,
    '// Defines every block that has been loaded as an element, for a site that writes `ir-` elements itself (#375).',
    `export { defineRegistered as defineBlocks } from '${from(entryDir, REGISTER)}';`,
    '',
  ].join('\n'),
);
for (const card of blocks) {
  const at = join(entryDir, 'blocks');
  const made = (card.madeFrom ?? []).filter(name => names.has(name));
  writeFileSync(
    join(at, `${card.name}.ts`),
    [
      NOTE,
      // A block whose code makes other blocks brings them along.
      ...made.map(name => `import './${name}.ts';`),
      `import { register } from '${from(at, REGISTER)}';`,
      `import { ${elementExport(card.name)} } from '${from(at, resolve(definition.root, dirname(card.file), card.targets?.['web'] ?? ''))}';`,
      `register({ name: '${card.name}', element: ${elementExport(card.name)} });`,
      '',
    ].join('\n'),
  );
}
/**
 * The behaviours `web/index.js` holds from the start: those a typical page uses (`tools/size/page.json`). A site with no
 * bundler asks for each file on its own, so the rest are loaded when a page names one (0282).
 */
const COMMON = (JSON.parse(readFileSync(join(ROOT, 'tools', 'size', 'page.json'), 'utf8')) as { behaviours: string[] }).behaviours;
writeFileSync(
  join(entryDir, 'index.ts'),
  [NOTE, "export * from './core.ts';", ...blocks.map(card => `import './blocks/${card.name}.ts';`), ...COMMON.map(name => `import './behaviours/${name}.ts';`), ...helperFiles.map(name => `import './helpers/${name}.ts';`), ''].join('\n'),
);
// 2a2. The brand over a site's MUI theme (0099), an entry of its own so the provider in a site is only the component and the
//      registry line. MUI is the site's: its createTheme is handed in. It needs no browser to be imported.
writeFileSync(join(entryDir, 'mui.ts'), [NOTE, `export * from '${from(entryDir, join(WEB_SOURCE, 'mui-brand.ts'))}';`, ''].join('\n'));
// 2a3. Drawing a block in an editor's browser (0170): the part an editor's page loads. Its worker is built below, in 2b1.
writeFileSync(
  join(entryDir, 'editor.ts'),
  [
    NOTE,
    `export { createBlockDrawer } from '${from(entryDir, join(WEB_SOURCE, 'block-drawer.ts'))}';`,
    `export type { BlockDrawer, BlockDrawerOptions, BlockToDraw, DrawnBlock } from '${from(entryDir, join(WEB_SOURCE, 'block-drawer.ts'))}';`,
    `export { valuesHash } from '${from(entryDir, join(WEB_SOURCE, 'values-hash.ts'))}';`,
    `export type { HashedValues } from '${from(entryDir, join(WEB_SOURCE, 'values-hash.ts'))}';`,
    `export { savedHtmlProblem } from '${from(entryDir, join(WEB_SOURCE, 'saved-html.ts'))}';`,
    `export type { SavedHtml, SavedHtmlRules } from '${from(entryDir, join(WEB_SOURCE, 'saved-html.ts'))}';`,
    '',
  ].join('\n'),
);
// The site's bundler decides development or production for the runtime (record 0051: a second blocks stylesheet is refused in
// development and warned in production). Bun would write in its own guess, so the expression is kept for the site's bundler.
const KEEP_MODE = { 'process.env.NODE_ENV': 'process.env.NODE_ENV' };
const web = await Bun.build({
  define: KEEP_MODE,
  entrypoints: [join(entryDir, 'core.ts'), join(entryDir, 'index.ts'), join(entryDir, 'mui.ts'), ...blocks.map(card => join(entryDir, 'blocks', `${card.name}.ts`)), ...behaviours.map(card => join(entryDir, 'behaviours', `${card.name}.ts`)), ...helperFiles.map(file => join(entryDir, 'helpers', `${file}.ts`))],
  plugins: [lazyBehaviours],
  root: entryDir,
  outdir: join(out, 'web'),
  naming: { entry: '[dir]/[name].[ext]', chunk: 'chunks/[name]-[hash].[ext]' },
  splitting: true,
  minify: true,
  target: 'browser',
  format: 'esm',
});
if (!web.success) throw new AggregateError(web.logs, 'The web runtime did not build.');
await joinCoreChunks(join(out, 'web'), file => file === 'mui.js' || file.startsWith('helpers/'));
refuseCircles(join(out, 'web'));

// 2a1. `web/editor.js`, one piece of its own: an editor's page asks for nothing else. Built with the rest, it would take along
//      the chunk of helpers the parts loaded on first use share (0170).
const editor = await Bun.build({ entrypoints: [join(entryDir, 'editor.ts')], outdir: join(out, 'web'), naming: 'editor.js', target: 'browser', format: 'esm', minify: true, define: KEEP_MODE });
if (!editor.success) throw new AggregateError(editor.logs, 'The editor entry did not build.');

// 2b. Drawing on the server: web/server.js, for Node. It draws a page with the same blocks and the same drawer into a
//     server-side document, and gives its HTML. The document is global only while blocks are defined (they extend HTMLElement) and while a page is drawn.
writeFileSync(
  join(entryDir, 'server.ts'),
  [
    NOTE,
    `import '${from(entryDir, join(WEB_SOURCE, 'server', 'scope-open.ts'))}';`,
    "import './index.ts';",
    `export { renderBlockToHtml, renderPageToHtml } from '${from(entryDir, join(WEB_SOURCE, 'server', 'render-html.ts'))}';`,
    `export type { ServerBlockOptions, ServerPageOptions } from '${from(entryDir, join(WEB_SOURCE, 'server', 'render-html.ts'))}';`,
    `export { blockProblems, piecesOfBlock } from '${from(entryDir, join(WEB_SOURCE, 'render', 'block-page.ts'))}';`,
    `export { fontHeadTags } from '${from(entryDir, join(WEB_SOURCE, 'server', 'font-links.ts'))}';`,
    `export { EARLY_PRESS, earlyPress } from '${from(entryDir, join(WEB_SOURCE, 'server', 'early-press.ts'))}';`,
    `export { firstStyles } from '${from(entryDir, join(WEB_SOURCE, 'server', 'first-styles.ts'))}';`,
    `export type { FirstStyles, FirstStylesOptions } from '${from(entryDir, join(WEB_SOURCE, 'server', 'first-styles.ts'))}';`,
    `export { ownerHeadTags } from '${from(entryDir, join(WEB_SOURCE, 'server', 'owner-links.ts'))}';`,
    `export { fromContentfulAsset, fromContentfulRichText } from '${from(entryDir, join(WEB_SOURCE, 'adapters', 'contentful.ts'))}';`,
    `export { contentProblems } from '${from(entryDir, join(WEB_SOURCE, 'render', 'render-page.ts'))}';`,
    // Last: once every block is defined, the server document leaves globalThis. Drawing brings it back for its own time.
    `import '${from(entryDir, join(WEB_SOURCE, 'server', 'scope-close.ts'))}';`,
    '',
  ].join('\n'),
);
const server = await Bun.build({ entrypoints: [join(entryDir, 'server.ts')], outdir: join(out, 'web'), naming: 'server.js', target: 'node', format: 'esm', minify: true, plugins: [noTestKey] });
if (!server.success) throw new AggregateError(server.logs, 'The server drawer did not build.');

// 2b1. The worker of `web/editor.js`, for a browser: the drawer of `web/server.js` with the same server document. What that document asks
//      of Node is stood in for, so the file reaches no network and no other file. It is one piece, for a site to serve as it is.
writeFileSync(
  join(entryDir, 'draw-block-worker.ts'),
  [
    NOTE,
    `import '${from(entryDir, join(WEB_SOURCE, 'server', 'worker-dom.ts'))}';`,
    "import './index.ts';",
    `import { serveBlocks } from '${from(entryDir, join(WEB_SOURCE, 'server', 'draw-in-worker.ts'))}';`,
    'serveBlocks();',
    '',
  ].join('\n'),
);
const blockWorker = await Bun.build({ entrypoints: [join(entryDir, 'draw-block-worker.ts')], outdir: join(out, 'web'), naming: 'draw-block-worker.js', target: 'browser', format: 'esm', minify: true, define: { 'process.env.NODE_ENV': '"production"' }, plugins: [workerStandIns, noTestKey] });
if (!blockWorker.success) throw new AggregateError(blockWorker.logs, 'The worker that draws blocks did not build.');

// 2b1a. The check and the generator for a browser (0190): `web/tools.js`, one piece, the same code as the command line's,
//       reading files held in memory. Nothing of Node is left in it, and no path of the machine it was built on.
writeFileSync(join(entryDir, 'tools.ts'), [NOTE, `export * from '${from(entryDir, join(import.meta.dir, 'in-browser', 'tools.ts'))}';`, ''].join('\n'));
const tools = await Bun.build({ entrypoints: [join(entryDir, 'tools.ts')], outdir: join(out, 'web'), naming: 'tools.js', target: 'browser', format: 'esm', minify: true, define: { 'import.meta.url': '"file:///inregister/web/tools.js"', 'process.env.NODE_ENV': '"production"' }, plugins: [inBrowser] });
if (!tools.success) throw new AggregateError(tools.logs, 'The browser build of the check and the generator did not build.');
write(
  'web/tools.d.ts',
  `// ${RELEASE.name} ${RELEASE.version}: types. Written by the release builder.
/** The files by their path, such as \`definition/inregister.json\`. Text, or the bytes of a font or a picture. */
export type Files = Readonly<Record<string, string | Uint8Array>>;
export interface Folders {
  /** The folder of the files that holds \`inregister.json\`. Default the top. */
  readonly definition?: string;
  /** Where the generated files would be written, beside the others. Default \`generated\`. */
  readonly out?: string;
  readonly fontBase?: string;
}
export interface Problem {
  readonly code: string;
  readonly severity: 'error' | 'warning';
  readonly message: string;
  readonly where: string;
  readonly fix: string;
}
export interface OutputFile {
  readonly path: string;
  readonly content: string | Uint8Array;
}
export function checkFiles(files: Files, folders?: Folders): Problem[];
export function generateFiles(files: Files, folders?: Folders): OutputFile[];
`,
);

// 2a0. The gateway's entry file (0060), built below in 2c2 and given types with the others. The registry's own mode (`only`: every
//      origin allowed, no cookie checks, one shared limit) is not for a site, so the release's `createGateway` has no such option
//      and throws if one is given. Everything else the gateway exports is passed on as it is.
const GATEWAY_SRC = from(entryDir, join(ROOT, 'packages', 'gateway', 'src', 'index.ts'));
writeFileSync(
  join(entryDir, 'gateway.ts'),
  [
    NOTE,
    `import { createGateway as createAnyGateway } from '${GATEWAY_SRC}';`,
    `import type { Gateway, GatewayOptions as AnyGatewayOptions } from '${GATEWAY_SRC}';`,
    `export * from '${GATEWAY_SRC}';`,
    '/** What a site gives its gateway. The registry mode, `only`, is not a site option. */',
    "export type GatewayOptions = Omit<AnyGatewayOptions, 'only'>;",
    'export function createGateway(options: GatewayOptions): Gateway {',
    "  if ('only' in options) throw new Error('The release gateway has no only option. That mode belongs to the registry; a site gateway checks every origin and cookie.');",
    '  return createAnyGateway(options);',
    '}',
    '',
  ].join('\n'),
);

// 2a. The React adapter, on its own so a site without React never loads it. React is the site's own: it is left out of
//     the build, so the site's one copy of React is the one the hooks use. The adapter only reads the layer it is given.
writeFileSync(join(entryDir, 'react.ts'), [NOTE, `export * from '${from(entryDir, join(WEB_SOURCE, 'adapters', 'react.ts'))}';`, ''].join('\n'));
for (const [format, naming] of [['esm', 'react.js'], ['cjs', 'react.cjs']] as const) {
  const built = await Bun.build({ entrypoints: [join(entryDir, 'react.ts')], outdir: join(out, 'web'), naming, target: 'browser', format, minify: true, external: ['react', 'react-dom'] });
  if (!built.success) throw new AggregateError(built.logs, `The React adapter (${naming}) did not build.`);
}

// 2b2. The same runtime as CommonJS, for tools that cannot load an ES module (Jest by default). Each file is one piece with
//      no splitting, so a block's code is in it once. The ES module build above stays the one a bundler should use.
for (const [entry, target] of [['core.ts', 'browser'], ['index.ts', 'browser'], ['server.ts', 'node'], ['mui.ts', 'browser']] as const) {
  const built = await Bun.build({ entrypoints: [join(entryDir, entry)], outdir: join(out, 'web'), naming: entry.replace(/\.ts$/, '.cjs'), target, format: 'cjs', minify: true, define: KEEP_MODE, plugins: [noTestKey] });
  if (!built.success) throw new AggregateError(built.logs, `The CommonJS build of ${entry} did not build.`);
}

// 2b3. Type declarations for the core and the server drawer, so a TypeScript site gets types with no setup. Written by
//      tsc from the same entry files, into web/types, with the specifiers that name a .ts file made to name the .js it stands for.
//      The web code takes only types from the definition package, so a file of those types stands in for it.
const DEFINITION_SRC = join(ROOT, 'packages', 'definition', 'src');
writeFileSync(
  join(entryDir, 'definition-types.ts'),
  [NOTE, `export type * from '${from(entryDir, join(DEFINITION_SRC, 'types.ts'))}';`, `export { isAllowedHeader, isRead, sentAs } from '${from(entryDir, join(DEFINITION_SRC, 'types.ts'))}';`, `export { fileFields, isFile } from '${from(entryDir, join(DEFINITION_SRC, 'schema.ts'))}';`, `export type { Breakpoint, ContainerSize, Responsive, ResponsiveOn, ResponsiveStep } from '${from(entryDir, join(DEFINITION_SRC, 'responsive.ts'))}';`, `export type { Piece, PieceIndex } from '${from(entryDir, join(DEFINITION_SRC, 'pieces.ts'))}';`, `export { assemble, BRAND_PART_PREFIX, BRANDS_INDEX_KEY, cutPieces, INDEX_KEY, PIECE_PREFIX, pieceKey } from '${from(entryDir, join(DEFINITION_SRC, 'pieces.ts'))}';`, `export type { Constraint } from '${from(entryDir, join(DEFINITION_SRC, 'constraints.ts'))}';`, `export type { Plan } from '${from(entryDir, join(DEFINITION_SRC, 'plan.ts'))}'; export { changedKey, entryHash, MAX_BY_VALUE, ownerOfName, signalValue, sliceOfPath, tagOf, versionTag } from '${from(entryDir, join(DEFINITION_SRC, 'plan.ts'))}';`, ''].join('\n'),
);
writeFileSync(
  join(entryDir, 'tsconfig.types.json'),
  JSON.stringify({
    extends: relative(entryDir, join(ROOT, 'tsconfig.base.json')),
    compilerOptions: {
      noEmit: false,
      declaration: true,
      emitDeclarationOnly: true,
      rootDir: ROOT,
      outDir: join(out, 'web', 'types'),
      types: [],
      baseUrl: '.',
      paths: { '@inregister/definition': ['./definition-types.ts'], '@inregister/definition/plan': ['./definition-types.ts'], '@inregister/definition/pieces': ['./definition-types.ts'], react: [relative(entryDir, join(ROOT, 'packages', 'web', 'node_modules', '@types', 'react'))] },
    },
    files: ['core.ts', 'server.ts', 'react.ts', 'gateway.ts', 'mui.ts', 'editor.ts'],
  }),
);
const tsc = Bun.spawnSync([join(ROOT, 'node_modules', '.bin', 'tsc'), '-p', join(entryDir, 'tsconfig.types.json')], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
if (!tsc.success) throw new Error(`The type declarations did not build.\n${tsc.stdout.toString()}${tsc.stderr.toString()}`);
const typesDir = join(out, 'web', 'types');
const typeEntry = relative(ROOT, entryDir).split('\\').join('/');
for (const file of new Bun.Glob('**/*.d.ts').scanSync(typesDir)) {
  const path = join(typesDir, file);
  const stand = from(dirname(path), join(typesDir, typeEntry, 'definition-types.js'));
  writeFileSync(
    path,
    readFileSync(path, 'utf8')
      // tsc writes a type it had to name itself as `import("./x.ts")`, with double quotes.
      .replace(/((?:from |import\()(["'])\.[^"']*)\.ts\2/g, '$1.js$2')
      .replaceAll("'@inregister/definition'", `'${stand}'`)
      .replaceAll("'@inregister/definition/plan'", `'${stand}'`)
      .replaceAll("'@inregister/definition/pieces'", `'${stand}'`),
  );
}
// The same declarations as CommonJS (.d.cts), for a TypeScript site that is CommonJS under moduleResolution node16 or
// nodenext. There a .d.ts in this package is read as an ES module, which a CommonJS file may not import, so the
// `require` condition points at these instead. Each names the .cjs file it stands for.
const cjsTypesDir = join(out, 'web', 'types-cjs');
const toCjs = (text: string): string => text.replace(/((?:from |import\()(["'])\.[^"']*)\.js\2/g, '$1.cjs$2');
for (const file of new Bun.Glob('**/*.d.ts').scanSync(typesDir)) {
  const target = join(cjsTypesDir, file.replace(/\.d\.ts$/, '.d.cts'));
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, toCjs(readFileSync(join(typesDir, file), 'utf8')));
}
const note = `// ${RELEASE.name} ${RELEASE.version}: types. Written by the release builder.`;
write('web/core.d.ts', `${note}\nexport * from './types/${typeEntry}/core.js';\n`);
write('web/index.d.ts', `${note}\nexport * from './core.js';\n`);
write('web/server.d.ts', `${note}\nexport * from './types/${typeEntry}/server.js';\n`);
write('web/core.d.cts', `${note}\nexport * from './types-cjs/${typeEntry}/core.cjs';\n`);
write('web/index.d.cts', `${note}\nexport * from './core.cjs';\n`);
write('web/server.d.cts', `${note}\nexport * from './types-cjs/${typeEntry}/server.cjs';\n`);
write('web/gateway.d.ts', `${note}\nexport * from './types/${typeEntry}/gateway.js';\n`);
write('web/gateway.d.cts', `${note}\nexport * from './types-cjs/${typeEntry}/gateway.cjs';\n`);
write('web/mui.d.ts', `${note}\nexport * from './types/${typeEntry}/mui.js';\n`);
write('web/mui.d.cts', `${note}\nexport * from './types-cjs/${typeEntry}/mui.cjs';\n`);
write('web/editor.d.ts', `${note}\nexport * from './types/${typeEntry}/editor.js';\n`);
write('web/react.d.ts', `${note}\nexport * from './types/${typeEntry}/react.js';\n`);
write('web/react.d.cts', `${note}\nexport * from './types-cjs/${typeEntry}/react.cjs';\n`);

// 2c. The drawing process the service starts: the same drawer, answering one page at a time.
writeFileSync(
  join(entryDir, 'draw-worker.ts'),
  [
    NOTE,
    `import '${from(entryDir, join(WEB_SOURCE, 'server', 'dom.ts'))}';`,
    "import './index.ts';",
    `import { renderToHtml } from '${from(entryDir, join(WEB_SOURCE, 'server', 'render-html.ts'))}';`,
    `import { serveDrawing } from '${from(entryDir, join(ROOT, 'packages', 'service', 'src', 'draw-loop.ts'))}';`,
    'serveDrawing(renderToHtml);',
    '',
  ].join('\n'),
);
const drawWorker = await Bun.build({ entrypoints: [join(entryDir, 'draw-worker.ts')], outdir: join(out, 'web'), naming: 'draw-worker.js', target: 'node', format: 'esm', minify: true, plugins: [noTestKey] });
if (!drawWorker.success) throw new AggregateError(drawWorker.logs, 'The drawing process did not build.');

// 2c2. The gateway (0060), for a site's own server: `web/gateway.js` and `web/gateway.cjs`, for Node only. It holds a visitor's
//      session and every token on the server, so it is its own entry and nothing else imports it: no browser entry, no block
//      and no drawer reaches it, and a test checks that. Building it for Node does not stop a bundler by itself. The guard is the
//      package's `browser: null` condition on `./gateway`, and it does not apply when a site's bundler sets its own conditions, when
//      server output that holds the gateway is shipped to a page, or when a file is imported by its deep path. A site imports the
//      gateway only from server code.
for (const [format, naming] of [['esm', 'gateway.js'], ['cjs', 'gateway.cjs']] as const) {
  const built = await Bun.build({ entrypoints: [join(entryDir, 'gateway.ts')], outdir: join(out, 'web'), naming, target: 'node', format, minify: true });
  if (!built.success) throw new AggregateError(built.logs, `The gateway (${naming}) did not build.`);
}

// 2d. A site that keeps the release in its own folder compiles every file again with its own compiler. Next.js's
//     compiler refuses a private member the minifier named `#_`, so each one gets another name (see private-names.ts).
//     Bun's bundler, before 1.4.1, can give a local the name of a helper further down the file, so an ES module's top-level
//     names are kept apart from its locals (see top-level-names.ts).
for (const file of new Bun.Glob('**/*.{js,cjs}').scanSync(join(out, 'web'))) {
  const path = join(out, 'web', file);
  const code = readFileSync(path, 'utf8');
  const safe = renameReservedPrivateNames(code, path);
  const renamed = file.endsWith('.js') ? keepTopLevelNamesApart(safe) : safe;
  if (renamed !== code) writeFileSync(path, renamed);
}

// 3. The atoms' stylesheet, as plain CSS. It is held to its gate first (record 0051): no @import, every document anchor
//    from the closed list with its :host twin, its release written in, and under its size budget.
const blocksCss = `/* ${RELEASE.name} ${RELEASE.version}: the atoms' stylesheet. Brand settings arrive separately. */\n${await blocksStylesheet(WEB_SOURCE, [...productBlocks(definition).map(card => `ir-${card.name}`), 'ir-page'])}`;
const gate = stylesheetGate(blocksCss, RELEASE.version);
if (gate.length > 0) {
  console.error(gate.join('\n'));
  console.error('\nNo release was made: the atoms stylesheet did not pass its gate.');
  process.exit(1);
}
write(`web/${STYLESHEET_FILE}`, blocksCss);
// The old name, the same bytes, so a site that imports `web/blocks.css` keeps working through this release (0066).
write(`web/${OLD_STYLESHEET_FILE}`, blocksCss);

// 3a. The script and the sheet as a matched pair, each also written under a name with its hash, and one manifest naming both,
//     so a site serving them with a long cache never pairs a cached old sheet with a new runtime (record 0051).
const sha256 = (content: string): string => createHash('sha256').update(content).digest('hex');
const hashed = (path: string, content: string): { file: string; hashed: string; sha256: string; bytes: number } => {
  const hash = sha256(content);
  const named = path.replace(/\.(\w+)$/, `.${hash.slice(0, 10)}.$1`);
  write(named, content);
  return { file: path, hashed: named, sha256: hash, bytes: new TextEncoder().encode(content).length };
};
write(
  'web/manifest.json',
  `${JSON.stringify(
    {
      name: RELEASE.name,
      release: RELEASE.version,
      note: 'The script and the atoms stylesheet of one release. Serve them together; the runtime refuses a sheet of another release.',
      script: hashed('web/index.js', readFileSync(join(out, 'web', 'index.js'), 'utf8')),
      core: hashed('web/core.js', readFileSync(join(out, 'web', 'core.js'), 'utf8')),
      stylesheet: { ...hashed(`web/${STYLESHEET_FILE}`, blocksCss), budget: STYLESHEET_BUDGET },
    },
    null,
    2,
  )}\n`,
);

// 3b. The same look as a Tailwind v4 preset, so a site's own coded blocks can use the `ir-` classes and keep brand settings
//     as the only source of looks.
// Which settings each class needs, read only by a site fixed at build time (0089, 0221). No browser loads it.
write('web/ir-atoms.needs.json', readFileSync(join(ROOT, 'packages', 'generate', 'src', 'needs.json'), 'utf8'));
write('web/tailwind.css', `/* ${RELEASE.name} ${RELEASE.version}: the atoms' Tailwind v4 preset. It holds no brand. */\n${await tailwindPreset(WEB_SOURCE)}`);

// 4. The command line tool, for plain Node.
const cli = await Bun.build({
  entrypoints: [join(import.meta.dir, 'node-cli.ts')],
  outdir: out,
  naming: 'cli.mjs',
  target: 'node',
  format: 'esm',
  banner: '#!/usr/bin/env node',
  plugins: [noTestKey],
});
if (!cli.success) throw new AggregateError(cli.logs, 'The command line tool did not build.');

// 5. What makes it a package.
write(
  'package.json',
  `${JSON.stringify(
    {
      name: RELEASE.package,
      version: RELEASE.version,
      description: 'InRegisterAi: the web runtime, the atoms, and the check, as one release.',
      private: true,
      type: 'module',
      main: './web/index.cjs',
      module: './web/index.js',
      types: './web/index.d.ts',
      // Each entry gives its types beside its file, for the module and for CommonJS, so TypeScript finds them under
      // moduleResolution bundler, node16 and nodenext. typesVersions does the same for the older node10 setting,
      // which does not read exports.
      exports: Object.fromEntries([
        ...(['index', 'core', 'server', 'react', 'mui'] as const).map(name => [
          name === 'index' ? '.' : `./${name}`,
          {
            import: { types: `./web/${name}.d.ts`, default: `./web/${name}.js` },
            require: { types: `./web/${name}.d.cts`, default: `./web/${name}.cjs` },
          },
        ]),
        // The gateway holds tokens and sessions, so it is for Node only: a bundler building for a browser is told there is no such entry (`browser: null`, first).
        ['./gateway', { browser: null, import: { types: './web/gateway.d.ts', default: './web/gateway.js' }, require: { types: './web/gateway.d.cts', default: './web/gateway.cjs' } }],
        // For an editor's page in a browser only, so there is no CommonJS of it. Its worker is served as a file of the site's own.
        ['./editor', { types: './web/editor.d.ts', default: './web/editor.js' }],
        ['./draw-block-worker.js', './web/draw-block-worker.js'],
        // The check and the generator, for a browser only.
        ['./tools', { types: './web/tools.d.ts', default: './web/tools.js' }],
        // One block each, by the package's name, so a site's generated blocks.js reaches the same copy as its import of `./core` (#125).
        ['./blocks/*', './web/blocks/*.js'],
        ['./behaviours/*', './web/behaviours/*.js'],
        ['./helpers/*', './web/helpers/*.js'],
        [`./${STYLESHEET_FILE}`, `./web/${STYLESHEET_FILE}`],
        [`./${OLD_STYLESHEET_FILE}`, `./web/${OLD_STYLESHEET_FILE}`],
        ['./manifest.json', './web/manifest.json'],
        ['./tailwind.css', './web/tailwind.css'],
        ['./package.json', './package.json'],
      ]),
      typesVersions: { '*': { core: ['./web/core.d.ts'], server: ['./web/server.d.ts'], react: ['./web/react.d.ts'], mui: ['./web/mui.d.ts'], editor: ['./web/editor.d.ts'], tools: ['./web/tools.d.ts'], gateway: ['./web/gateway.d.ts'] } },
      bin: { inregister: './cli.mjs' },
      // Only `./react` needs it, and it uses the site's own copy.
      peerDependencies: { react: '>=18' },
      peerDependenciesMeta: { react: { optional: true } },
      engines: { node: '>=20' },
      license: 'Apache-2.0',
    },
    null,
    2,
  )}\n`,
);
write('README.md', readme(blocks.length));

console.log(`Wrote ${RELEASE.name} ${RELEASE.version} to ${relative(ROOT, out) || '.'}/ with ${blocks.length} atoms.`);
