import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('a press on the page, held for sign-in, is worked out again from the kept state', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'visitor-press.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  const seen = lines.at(-1) === '' ? run.stderr.toString() : JSON.parse(lines.at(-1) ?? '{}');
  expect(seen).toEqual({ drawn: true, held: '{"ids":["a","b"]}', outcomes: ['done'], kept: '{"ids":["a","b","c"]}' });
}, 60_000);
