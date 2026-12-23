/** A composition's event is what was raised inside it, never the browser's event of the same name (0053). */
import { expect, test } from 'bun:test';
import { join } from 'node:path';

test('a page hears a composition\'s own events, and none the browser fires by the same name', () => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'composition-events.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(JSON.parse(lines[lines.length - 1] ?? '{}')).toEqual({ browsers: [], typed: [{ action: 'searched', args: { value: 'sea' } }, { action: 'changed', args: { value: 'sea' } }], renamed: [{ action: 'renamed', args: { value: 'raised' } }], errors: [] });
}, 60_000);
