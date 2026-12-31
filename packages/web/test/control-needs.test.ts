import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = Record<string, any> & { errors: string[] };
let seen: Seen;

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'control-needs.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

test('a bound pressed follows its value after the button turned itself over', () => {
  const on = 'true';
  const off = 'false';
  expect(seen['pressed']).toEqual([
    [on, off, off],
    // Pressed again, `a` still holds the value, so it stays pressed.
    [on, off, off],
    [on, off, off],
    [off, on, off],
    [off, on, off],
    // Bound with no change to answer, the press is kept until the page says otherwise.
    [off, on, on],
    [off, on, off],
    [off, on, on],
    [off, on, off],
  ]);
});

test('nothing is said on the console', () => {
  expect(seen.errors).toEqual([]);
});
