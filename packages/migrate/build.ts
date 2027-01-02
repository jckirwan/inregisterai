/**
 * Builds the npm package @inregisterai/migrate into a folder (packages/migrate/dist by default):
 * bundled files for Node 22 or later, its package.json, the README and the licence.
 * Publish from that folder: `cd packages/migrate/dist && npm publish --access public`.
 */
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { refuseMachinePaths } from '../../tools/machine-paths/machine-paths.ts';

const here = import.meta.dir;
const root = resolve(here, '..', '..');
const out = resolve(process.argv[2] ?? join(here, 'dist'));
const version = process.env['MIGRATE_VERSION'] ?? '0.4.0';

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'dist'), { recursive: true });

const built = await Bun.build({
  entrypoints: [join(here, 'src', 'cli.ts')],
  target: 'node',
  format: 'esm',
  minify: false,
  banner: '#!/usr/bin/env node',
  outdir: join(out, 'dist'),
  naming: { entry: 'cli.js', chunk: 'chunk-[hash].js' },
  // capture needs a browser; it is loaded only when asked for, so playwright stays outside the bundle.
  external: ['playwright'],
  splitting: true,
});
if (!built.success) {
  for (const log of built.logs) console.error(log);
  process.exit(1);
}

// The bundler writes where a file stood into it, for code that asks for its own folder. The parser only reads that, so any path will do.
for (const name of readdirSync(join(out, 'dist'))) {
  const file = join(out, 'dist', name);
  const text = readFileSync(file, 'utf8');
  if (text.includes(root)) writeFileSync(file, text.replaceAll(root, '/inregisterai'));
}

// The recipes go with the tool: each card and recipe.json, and no pictures.
const recipes = join(root, 'recipes');
for (const file of (readdirSync(recipes, { recursive: true }) as string[]).filter((one) => one.endsWith('.json'))) {
  mkdirSync(dirname(join(out, 'recipes', file)), { recursive: true });
  copyFileSync(join(recipes, file), join(out, 'recipes', file));
}

const pkg = {
  name: '@inregisterai/migrate',
  version,
  description: 'Move a frontend onto InRegisterAi from a drift scan: draft a definition, apply the fixes with one right answer, verify them, and read a running site.',
  license: 'Apache-2.0',
  type: 'module',
  bin: { 'inregisterai-migrate': 'dist/cli.js' },
  files: ['dist', 'recipes', 'README.md', 'LICENSE', 'NOTICE', 'THIRD-PARTY.txt', 'CHANGELOG.md'],
  engines: { node: '>=22' },
  peerDependencies: { playwright: '>=1.40' },
  peerDependenciesMeta: { playwright: { optional: true } },
  keywords: ['design-system', 'migration', 'codemod', 'drift', 'inregisterai'],
  homepage: 'https://www.inregisterai.dev',
  repository: { type: 'git', url: 'git+https://github.com/jckirwan/inregisterai.git', directory: 'packages/migrate' },
  bugs: { url: 'https://github.com/jckirwan/inregisterai/issues' },
};
writeFileSync(join(out, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
copyFileSync(join(here, 'README.md'), join(out, 'README.md'));
copyFileSync(join(here, 'CHANGELOG.md'), join(out, 'CHANGELOG.md'));
copyFileSync(join(root, 'LICENSE'), join(out, 'LICENSE'));
// The swap reads a site's source with TypeScript's parser. It is in a chunk of its own, loaded only then, so the package needs no other.
const parser = join(root, 'node_modules', 'typescript');
writeFileSync(join(out, 'NOTICE'), `${readFileSync(join(root, 'NOTICE'), 'utf8').trimEnd()}\n\nTypeScript (in dist)\n  Copyright Microsoft Corporation. Licensed under the Apache License, Version 2.0.\n  https://github.com/microsoft/TypeScript\n  What it holds of others is listed in THIRD-PARTY.txt.\n`);
copyFileSync(join(parser, 'ThirdPartyNoticeText.txt'), join(out, 'THIRD-PARTY.txt'));
refuseMachinePaths(out);
console.log(`Built ${pkg.name}@${version} in ${out}`);
