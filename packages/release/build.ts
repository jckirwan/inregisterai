/**
 * Builds the npm package @inregisterai/release into a folder (packages/release/dist by default): the release that
 * `bun run release` writes, named and described for npm, with its licence files and the notices of what is bundled in it.
 * Publish from that folder: `cd packages/release/dist && npm publish --access public`.
 *
 * Its version is the runtime's own (packages/web/src/release.ts), so it is never given here.
 */
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { refuseMachinePaths } from '../../tools/machine-paths/machine-paths.ts';
import { holdFolder } from './src/hold-folder.ts';
import { inBrowser } from './src/in-browser/plugin.ts';

const here = import.meta.dir;
const root = resolve(here, '..', '..');
const out = resolve(process.argv[2] ?? join(here, 'dist'));

/** The npm name. Sites install it under the name the code imports, `@inregister/release` (an npm alias). */
const NPM_NAME = '@inregisterai/release';

function bun(args: string[]): void {
  const done = Bun.spawnSync([process.execPath, ...args], { cwd: root, stdout: 'pipe', stderr: 'pipe' });
  if (!done.success) {
    console.error(`${done.stdout.toString()}${done.stderr.toString()}`);
    process.exit(1);
  }
}
bun([join(root, 'packages', 'generate', 'src', 'cli.ts'), join(root, 'definition'), join(root, 'generated')]);
bun([join(here, 'src', 'cli.ts'), out]);

/** Every package whose code is inside one of the bundles, read from the source maps of the same entries built again. */
async function bundled(): Promise<string[]> {
  const entries = join(root, 'generated', 'release', 'entries');
  // Another release build may be writing them again: this waits for it, and it for this.
  holdFolder(entries);
  const scratch = mkdtempSync(join(tmpdir(), 'inregister-bundled-'));
  const folders = new Set<string>();
  // Tailwind writes its reset into the stylesheets, so no bundle's map names it.
  folders.add(dirname(Bun.resolveSync('tailwindcss/package.json', here)));
  try {
    const builds: [string, 'node' | 'browser'][] = [
      [join(entries, 'index.ts'), 'browser'],
      [join(entries, 'react.ts'), 'browser'],
      [join(entries, 'server.ts'), 'node'],
      [join(entries, 'draw-worker.ts'), 'node'],
      [join(entries, 'gateway.ts'), 'node'],
      [join(entries, 'tools.ts'), 'browser'],
      [join(here, 'src', 'node-cli.ts'), 'node'],
    ];
    for (const [index, [entry, target]] of builds.entries()) {
      const outdir = join(scratch, String(index));
      const built = await Bun.build({ entrypoints: [entry], outdir, target, format: 'esm', sourcemap: 'external', external: ['react', 'react-dom'], plugins: entry.endsWith('tools.ts') ? [inBrowser] : [] });
      if (!built.success) throw new AggregateError(built.logs, `${entry} did not build.`);
      for (const map of new Bun.Glob('**/*.map').scanSync(outdir)) {
        const file = join(outdir, map);
        for (const source of (JSON.parse(readFileSync(file, 'utf8')) as { sources: string[] }).sources) {
          const path = resolve(dirname(file), source);
          const found = /^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(path.split('\\').join('/'));
          if (found !== null) folders.add(found[1]!);
        }
      }
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  return [...folders];
}

function notices(folders: string[]): string {
  const parts = new Map<string, string>();
  for (const folder of folders) {
    const pack = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as { name: string; version: string; license?: string; author?: string | { name?: string } };
    const licences = readdirSync(folder)
      .filter(name => /^(licen[cs]e|copying|notice)/i.test(name) && statSync(join(folder, name)).isFile())
      .sort()
      .map(name => readFileSync(join(folder, name), 'utf8').trim());
    const author = typeof pack.author === 'string' ? pack.author : pack.author?.name;
    const terms = licences.length > 0 ? licences.join('\n\n') : `Its package holds no licence file. It says it is licensed under ${pack.license ?? 'no named licence'}${author === undefined ? '' : `, by ${author}`}.`;
    parts.set(`${pack.name} ${pack.version}`, `${pack.name} ${pack.version} (${pack.license ?? 'see below'})\n\n${terms}`);
  }
  const rule = `\n\n${'-'.repeat(72)}\n\n`;
  return `This release has code from these packages bundled into it. Each keeps its own licence.${rule}${[...parts.keys()].sort().map(key => parts.get(key)!).join(rule)}\n`;
}

writeFileSync(join(out, 'THIRD-PARTY-NOTICES.txt'), notices(await bundled()));
copyFileSync(join(root, 'LICENSE'), join(out, 'LICENSE'));
copyFileSync(join(root, 'NOTICE'), join(out, 'NOTICE'));

const file = join(out, 'package.json');
const { private: _private, ...written } = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown> & { version: string };
const pack = {
  ...written,
  name: NPM_NAME,
  description: 'InRegisterAi: the web runtime, the atoms, and the check, as one release. A design system delivered as a live service.',
  bin: { inregister: 'cli.mjs' },
  files: ['web', 'library', 'recipes', 'cli.mjs', 'README.md', 'LICENSE', 'NOTICE', 'THIRD-PARTY-NOTICES.txt'],
  publishConfig: { access: 'public' },
  keywords: ['design-system', 'web-components', 'inregisterai'],
  homepage: 'https://www.inregisterai.dev',
  repository: { type: 'git', url: 'git+https://github.com/jckirwan/inregisterai.git', directory: 'packages/release' },
  bugs: { url: 'https://github.com/jckirwan/inregisterai/issues' },
};
writeFileSync(file, `${JSON.stringify(pack, null, 2)}\n`);

refuseMachinePaths(out);

// The size report: what a site downloads and what lands on its disk.
const kb = (bytes: number): string => Math.ceil(bytes / 1024).toLocaleString('en-US');
const groups = new Map<string, { files: number; bytes: number }>();
for (const path of new Bun.Glob('**/*').scanSync(out)) {
  const [first, ...rest] = path.split(/[\\/]/);
  const group = rest.length === 0 ? first! : `${first}/`;
  const at = groups.get(group) ?? { files: 0, bytes: 0 };
  groups.set(group, { files: at.files + 1, bytes: at.bytes + statSync(join(out, path)).size });
}
const row = (name: string, files: number, size: string): string => `  ${name.padEnd(26)}${String(files).padStart(5)} files  ${size}`;
console.log(`Built ${NPM_NAME}@${written.version} in ${out}`);
for (const [name, at] of [...groups].sort((a, b) => b[1].bytes - a[1].bytes)) console.log(row(name, at.files, `${kb(at.bytes).padStart(7)} KB`));
const total = [...groups.values()].reduce((sum, one) => ({ files: sum.files + one.files, bytes: sum.bytes + one.bytes }), { files: 0, bytes: 0 });
const dry = existsSync(file) ? Bun.spawnSync(['npm', 'pack', '--dry-run', '--json'], { cwd: out, stdout: 'pipe', stderr: 'pipe' }) : undefined;
const packed = dry?.success === true ? (JSON.parse(dry.stdout.toString()) as { size: number }[])[0]?.size : undefined;
console.log(row('total', total.files, `${kb(total.bytes).padStart(7)} KB unpacked${packed === undefined ? '' : `, ${kb(packed)} KB packed`}`));
