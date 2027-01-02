/**
 * Builds the npm package @inregisterai/scan into a folder (packages/scan/dist by default):
 * one bundled file for Node 22 or later, its package.json, the README and the licence.
 * Publish from that folder: `cd packages/scan/dist && npm publish --access public`.
 */
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { refuseMachinePaths } from '../../tools/machine-paths/machine-paths.ts';

const here = import.meta.dir;
const root = resolve(here, '..', '..');
const out = resolve(process.argv[2] ?? join(here, 'dist'));
const version = process.env['SCAN_VERSION'] ?? '0.5.0';

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'dist'), { recursive: true });

const built = await Bun.build({
  entrypoints: [join(here, 'src', 'cli.ts')],
  target: 'node',
  format: 'esm',
  minify: false,
  banner: '#!/usr/bin/env node',
  outdir: join(out, 'dist'),
  naming: 'cli.js',
  define: { SCAN_VERSION: JSON.stringify(version) },
});
if (!built.success) {
  for (const log of built.logs) console.error(log);
  process.exit(1);
}

const pkg = {
  name: '@inregisterai/scan',
  version,
  description: 'Scan a frontend codebase (React, Vue, Angular, Svelte, server templates and more) for design-system drift: hand-built controls, typed-in colours and words, hand-written backend calls, likely copies and accessibility gaps.',
  license: 'Apache-2.0',
  type: 'module',
  bin: { 'inregisterai-scan': 'dist/cli.js' },
  files: ['dist', 'README.md', 'LICENSE', 'NOTICE', 'CHANGELOG.md'],
  engines: { node: '>=22' },
  keywords: ['design-system', 'drift', 'react', 'vue', 'angular', 'svelte', 'lint', 'accessibility', 'scanner'],
  homepage: 'https://www.inregisterai.dev',
  repository: { type: 'git', url: 'git+https://github.com/jckirwan/inregisterai.git', directory: 'packages/scan' },
  bugs: { url: 'https://github.com/jckirwan/inregisterai/issues' },
};
writeFileSync(join(out, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
copyFileSync(join(here, 'README.md'), join(out, 'README.md'));
copyFileSync(join(here, 'CHANGELOG.md'), join(out, 'CHANGELOG.md'));
copyFileSync(join(root, 'LICENSE'), join(out, 'LICENSE'));
copyFileSync(join(root, 'NOTICE'), join(out, 'NOTICE'));
refuseMachinePaths(out);
console.log(`Built ${pkg.name}@${version} in ${out}`);
