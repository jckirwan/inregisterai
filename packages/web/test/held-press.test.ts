import { expect, test } from 'bun:test';
import { join } from 'node:path';

/** A press held for a behaviour on its way (0281): one for each part, and dropped where it could now do something else. */
test('a held press is made once, and not on what has changed or cannot be pressed', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'held-press.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  expect(JSON.parse(run.stdout.toString().trim())).toEqual({ same: 1, changed: 0, hidden: 0, off: 0, never: 1, after: 2 });
}, 30_000);
