import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('slot content an outlet draws once per item gets one set of ids per item, kept by key when the list reorders (0053)', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'outlet-in-list.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(JSON.parse(lines[lines.length - 1] ?? '{}')).toEqual({ two: true, keptOnReorder: true });
}, 60_000);
