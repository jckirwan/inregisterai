/**
 * SPIKE. `bun spike/behaviours/size.ts`: minified and gzipped bytes of the coded dialog and tabs against the composition
 * runtime (signals, interpreter, four behaviours, the surface atom) plus the two composition cards. The shared base (IrBlock,
 * ids, register) is built on its own so it can be taken off both.
 */
import { gzipSync } from 'node:zlib';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const web = join(import.meta.dir, '..', '..', 'packages', 'web', 'src');
const here = join(import.meta.dir, 'src');
const entries: Record<string, string> = {
  base: `export { IrBlock } from '${web}/blocks/base.ts'; export { blockTag } from '${web}/blocks/register.ts'; export { nextId } from '${web}/blocks/ids.ts';`,
  coded: `export { IrDialog } from '${web}/blocks/dialog.ts'; export { IrTabs } from '${web}/blocks/tabs.ts';`,
  composed: `export { defineComposition } from '${here}/compose.ts'; export { IrXOverlaySurface } from '${here}/overlay-surface.ts';`,
  cards: `export { default as d } from '${import.meta.dir}/compositions/dialog.json'; export { default as t } from '${import.meta.dir}/compositions/tabs.json';`,
};
const dir = mkdtempSync(join(tmpdir(), 'ir-spike-size-'));
try {
  for (const [name, source] of Object.entries(entries)) {
    const file = join(dir, `${name}.ts`);
    writeFileSync(file, source);
    const built = await Bun.build({ entrypoints: [file], minify: true, target: 'browser' });
    const text = (await built.outputs[0]?.text()) ?? '';
    console.log(`${name.padEnd(9)} ${String(text.length).padStart(6)} bytes minified, ${String(gzipSync(text).length).padStart(5)} gzipped`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
