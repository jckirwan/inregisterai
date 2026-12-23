/** React keeps what a list shows while the next answer is on its way, as `ir-page` does (record 0088). */
import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('the rows stay, marked busy, until the newest answer is in, and stay when it fails', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'use-page-data.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  expect(run.stderr.toString()).not.toContain('error:');
  const lines = run.stdout.toString().trim().split('\n');
  expect(JSON.parse(lines[lines.length - 1] ?? '{}')).toEqual({
    first: '- pending',
    answered: '1 ready',
    'asked page 2': '1 pending',
    'asked page 3': '1 pending',
    'page 3 answers': '3 ready',
    'page 2 answers late': '3 ready',
    'asked page 4': '3 pending',
    'page 4 fails': '3 error',
  });
}, 60_000);
