import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('a worker that draws blocks has no way to reach the network, none can be put back, and it draws nothing too large (0170)', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'draw-in-worker.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  expect(run.exitCode).toBe(0);
  expect(JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}')).toEqual({ left: ['onmessage', 'postMessage'], put: 'refused', quick: true, answers: {
    fits: 'drawn',
    list: 'A list may be at most 200 long.',
    text: 'A text may be at most 10000 characters.',
    texts: 'The texts of a block may be at most 262144 characters.',
    all: 'A block may hold at most 5000 values.',
    deep: 'The values of a block may nest at most 100 deep.',
    html: 'The page is too large.',
  } });
}, 30_000);
