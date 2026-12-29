import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('a worker that draws blocks has no way to reach the network, and none can be put back (0170)', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'draw-in-worker.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  expect(run.exitCode).toBe(0);
  expect(JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}')).toEqual({ left: ['onmessage', 'postMessage'], put: 'refused' });
});
