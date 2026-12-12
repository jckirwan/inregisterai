import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { writeGenerated } from '../../generate/src/index.ts';
import { blockElementNames, blocksStylesheet } from '../../release/src/css.ts';
import { SERVE_USAGE, runServe } from './serve.ts';
import type { LiveParts } from './serve.ts';

const WEB_SOURCE = join(import.meta.dir, '..', '..', 'web', 'src');

/** The live side, as the product's own source provides it. */
export const SOURCE_LIVE: LiveParts = {
  drawerFile: join(import.meta.dir, 'draw-worker.ts'),
  // The drawing process loads the generated list of registrations. With no --out folder, one is written to a temporary place.
  drawerArgs: (registry, outDir) => {
    // The real path, because the generated file reaches the product's code by a relative path, and a temporary folder is often a link.
    const folder = outDir === undefined ? realpathSync(mkdtempSync(join(tmpdir(), 'inregister-serve-'))) : resolve(outDir);
    if (outDir === undefined) writeGenerated(registry.definition, folder);
    return [join(folder, 'web', 'registered.ts')];
  },
  blocksCss: registry => blocksStylesheet(WEB_SOURCE, blockElementNames(registry.definition), (registry.definition.manifest.registerFrom ?? []).map(folder => resolve(registry.root, folder))),
};

if (import.meta.main) {
  try {
    process.exit(await runServe(process.argv.slice(2), '0.0.0', SOURCE_LIVE));
  } catch (problem) {
    console.error(problem instanceof Error ? problem.message : String(problem));
    console.error(`Usage: bun run ${SERVE_USAGE}`);
    process.exit(2);
  }
}
