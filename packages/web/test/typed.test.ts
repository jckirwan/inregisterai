import { expect, test } from 'bun:test';
import { join } from 'node:path';

/** A page keeps what was typed while its visitor signs in again, never a password, a hidden value or a one-time code. */
test('kept typed work skips password, hidden and one-time-code fields (security review 1)', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'typed.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  const seen = JSON.parse(lines[lines.length - 1] || JSON.stringify({ error: run.stderr.toString() })) as { kept?: string[]; error?: string };
  expect(seen).toEqual({ kept: ['email#0', 'note#0'] });
}, 60_000);
