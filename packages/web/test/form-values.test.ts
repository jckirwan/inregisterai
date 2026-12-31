import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('a form sends what its own fields hold, and no secret', () => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'form-values.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  expect(JSON.parse(lines[lines.length - 1] || '{}')).toEqual({ values: { plain: '1' } });
}, 60_000);
