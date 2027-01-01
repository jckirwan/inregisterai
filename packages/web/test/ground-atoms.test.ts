import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('a heading holds its one link, whatever its rank, and a current link says so (0271, 0273)', () => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'ground-atoms.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const seen = JSON.parse(run.stdout.toString().trim().split('\n').at(-1) ?? '{}') as Record<string, unknown>;
  expect(seen).toEqual({ headings: 1, links: 1, words: 'A title', current: 'page', marked: true });
}, 60_000);
