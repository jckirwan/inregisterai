/**
 * `bun run size`: what a site downloads, held to `tools/size/budgets.json` (record 0225). It builds a release, then counts
 * gzipped bytes of what a page waits for before its first paint. A part loaded later, by `import()`, is left out, as a
 * site's bundler puts it in a file of its own.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { BunPlugin } from 'bun';

const ROOT = resolve(import.meta.dir, '..', '..');
const budgets = JSON.parse(readFileSync(join(import.meta.dir, 'budgets.json'), 'utf8')) as Record<string, [number, string]>;
const page = JSON.parse(readFileSync(join(import.meta.dir, 'page.json'), 'utf8')) as { blocks: string[]; behaviours: string[] };
const out = mkdtempSync(join(tmpdir(), 'ir-size-'));
const release = join(out, 'release');
const web = join(release, 'web');

/** Leaves what is imported on use out of the bundle, so what is left is what comes first. */
const later: BunPlugin = {
  name: 'loaded-later',
  setup(build) {
    build.onResolve({ filter: /^\./ }, args => (args.kind === 'dynamic-import' ? { path: args.path, external: true } : undefined));
  },
};

const gzipped = (bytes: Uint8Array): number => Bun.gzipSync(new Uint8Array(bytes), { level: 9 }).length;

/** The gzipped bytes of a site's first script: these files of the release and all they import at once, as one file. */
async function first(files: readonly string[]): Promise<number> {
  const entry = join(out, 'entry.js');
  writeFileSync(entry, [`export * from './release/web/core.js';`, ...files.map(file => `import './release/web/${file}';`), ''].join('\n'));
  const built = await Bun.build({ entrypoints: [entry], target: 'browser', format: 'esm', minify: true, plugins: [later] });
  if (!built.success) throw new AggregateError(built.logs, 'The page did not bundle.');
  return gzipped(new Uint8Array(await built.outputs[0]!.arrayBuffer()));
}

try {
  const made = Bun.spawnSync([process.execPath, 'packages/release/src/cli.ts', release], { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  if (!made.success) throw new Error(`${made.stdout.toString()}${made.stderr.toString()}`);
  const seen: Record<string, number> = {
    'core.js': gzipped(readFileSync(join(web, 'core.js'))),
    'core, first load': await first([]),
    'stylesheet': gzipped(readFileSync(join(web, 'ir-atoms.css'))),
    'typical page, first load': await first([...page.blocks.map(name => `blocks/${name}.js`), ...page.behaviours.map(name => `behaviours/${name}.js`)]),
  };
  const over: string[] = [];
  for (const [name, bytes] of Object.entries(seen)) {
    const budget = budgets[name]?.[0];
    console.log(`  ${name.padEnd(28)}${(bytes / 1000).toFixed(1).padStart(7)} kB gzip   budget ${budget === undefined ? 'none' : `${budget} kB`}`);
    if (budget === undefined || bytes > budget * 1000) over.push(name);
  }
  if (over.length > 0) {
    console.error(`\nSize gate failed: over budget, or with none: ${over.join(', ')}. Put what a page does not need at first in a part loaded when it is used; the budget is not raised.`);
    process.exitCode = 1;
  } else console.log('\nSize gate passed.');
} finally {
  rmSync(out, { recursive: true, force: true });
}
