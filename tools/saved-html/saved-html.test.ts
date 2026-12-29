import { expect, test } from 'bun:test';
import { join } from 'node:path';

// An atom that writes a new attribute, class or element is refused by every site until this is run again, so the suite holds it.
test('the list of what the drawer writes is what it writes now', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'record.ts'), '--check'], { stdout: 'pipe', stderr: 'pipe' });
  expect(run.stderr.toString()).toBe('');
  expect(run.exitCode).toBe(0);
}, 180_000);
