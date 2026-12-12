/**
 * `bun run release [outDir]`: writes a self-contained release of the product, by default to `dist/release`.
 *
 * A site uses the release without the product's source, its Tailwind setup, or bun:
 *
 *   web/index.js     the web runtime and every product block, as one ES module, with no definition of its own
 *   web/blocks.css   the blocks' stylesheet as plain CSS, with no brand in it
 *   cli.mjs          check, generate and find, for plain Node
 *   library/         the cards and settings a definition built on the release reads
 *   package.json, README.md
 *
 * The sample definition must pass the check first. A release is never made from a definition that fails.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { elementExport, loadDefinition } from '@inregister/definition';
import { check, formatReport, summarize } from '../../check/src/index.ts';
import { blocksStylesheet } from './css.ts';
import { RELEASE, libraryFiles, productBlocks } from './library.ts';
import { readme } from './readme.ts';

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

// 2. The web runtime, split so a site loads only the blocks its pages use:
//    web/core.js           everything the web offers except the sample definition, with no blocks
//    web/blocks/<name>.js  one block each. Importing it registers the block (and the blocks its code makes)
//    web/index.js          the core and every block, for a site that does not use generate's list
// They are built together, so they share one copy of the core and one list of registrations.
const entryDir = join(ROOT, 'generated', 'release', 'entries');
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
writeFileSync(
  join(entryDir, 'core.ts'),
  [
    NOTE,
    `export * from '${from(entryDir, join(WEB_SOURCE, 'public.ts'))}';`,
    '// A site that registers its own coded blocks needs this: the file its generate writes calls it, and nothing else should.',
    `export { register } from '${from(entryDir, REGISTER)}';`,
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
writeFileSync(join(entryDir, 'index.ts'), [NOTE, "export * from './core.ts';", ...blocks.map(card => `import './blocks/${card.name}.ts';`), ''].join('\n'));
const web = await Bun.build({
  entrypoints: [join(entryDir, 'core.ts'), join(entryDir, 'index.ts'), ...blocks.map(card => join(entryDir, 'blocks', `${card.name}.ts`))],
  root: entryDir,
  outdir: join(out, 'web'),
  naming: { entry: '[dir]/[name].[ext]', chunk: 'chunks/[name]-[hash].[ext]' },
  splitting: true,
  minify: true,
  target: 'browser',
  format: 'esm',
});
if (!web.success) throw new AggregateError(web.logs, 'The web runtime did not build.');

// 2b. Drawing on the server: web/server.js, for Node. It draws a page with the same blocks and the same drawer into a
//     server-side document, and gives its HTML. The document comes first, because blocks extend HTMLElement.
writeFileSync(
  join(entryDir, 'server.ts'),
  [
    NOTE,
    `import '${from(entryDir, join(WEB_SOURCE, 'server', 'dom.ts'))}';`,
    "import './index.ts';",
    `export { renderPageToHtml } from '${from(entryDir, join(WEB_SOURCE, 'server', 'render-html.ts'))}';`,
    `export type { ServerPageOptions } from '${from(entryDir, join(WEB_SOURCE, 'server', 'render-html.ts'))}';`,
    `export { fontHeadTags } from '${from(entryDir, join(WEB_SOURCE, 'server', 'font-links.ts'))}';`,
    `export { fromContentfulRichText } from '${from(entryDir, join(WEB_SOURCE, 'adapters', 'contentful.ts'))}';`,
    `export { contentProblems } from '${from(entryDir, join(WEB_SOURCE, 'render', 'render-page.ts'))}';`,
    '',
  ].join('\n'),
);
const server = await Bun.build({ entrypoints: [join(entryDir, 'server.ts')], outdir: join(out, 'web'), naming: 'server.js', target: 'node', format: 'esm', minify: true });
if (!server.success) throw new AggregateError(server.logs, 'The server drawer did not build.');

// 2c. The drawing process the service starts: the same drawer, answering one page at a time.
writeFileSync(
  join(entryDir, 'draw-worker.ts'),
  [
    NOTE,
    `import '${from(entryDir, join(WEB_SOURCE, 'server', 'dom.ts'))}';`,
    "import './index.ts';",
    `import { renderPageToHtml } from '${from(entryDir, join(WEB_SOURCE, 'server', 'render-html.ts'))}';`,
    `import { serveDrawing } from '${from(entryDir, join(ROOT, 'packages', 'service', 'src', 'draw-loop.ts'))}';`,
    'serveDrawing(options => renderPageToHtml(options));',
    '',
  ].join('\n'),
);
const drawWorker = await Bun.build({ entrypoints: [join(entryDir, 'draw-worker.ts')], outdir: join(out, 'web'), naming: 'draw-worker.js', target: 'node', format: 'esm', minify: true });
if (!drawWorker.success) throw new AggregateError(drawWorker.logs, 'The drawing process did not build.');

// 3. The blocks' stylesheet, as plain CSS.
write('web/blocks.css', `/* ${RELEASE.name} ${RELEASE.version}: the blocks' stylesheet. Brand settings arrive separately. */\n${await blocksStylesheet(WEB_SOURCE)}`);

// 4. The command line tool, for plain Node.
const cli = await Bun.build({
  entrypoints: [join(import.meta.dir, 'node-cli.ts')],
  outdir: out,
  naming: 'cli.mjs',
  target: 'node',
  format: 'esm',
  banner: '#!/usr/bin/env node',
});
if (!cli.success) throw new AggregateError(cli.logs, 'The command line tool did not build.');

// 5. What makes it a package.
write(
  'package.json',
  `${JSON.stringify(
    {
      name: RELEASE.package,
      version: RELEASE.version,
      description: 'InRegisterAi: the web runtime, the blocks, and the check, as one release.',
      private: true,
      type: 'module',
      exports: { '.': './web/index.js', './blocks.css': './web/blocks.css', './package.json': './package.json' },
      bin: { inregister: './cli.mjs' },
      engines: { node: '>=18' },
      license: 'Apache-2.0',
    },
    null,
    2,
  )}\n`,
);
write('README.md', readme(blocks.length));

console.log(`Wrote ${RELEASE.name} ${RELEASE.version} to ${relative(ROOT, out) || '.'}/ with ${blocks.length} blocks.`);
