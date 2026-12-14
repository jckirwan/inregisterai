import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Seen {
  none: number;
  arrived: (string | null)[];
  going: { leave: string | null; inert: boolean; hidden: string | null }[];
  gone: number;
}
let seen: Seen;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'enter-leave.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
}, 60_000);

describe('enter and leave on a block shown by when', () => {
  test('nothing is drawn while the state says no', () => {
    expect(seen.none).toBe(0);
  });
  test('a block with an enter step carries it, and one without carries nothing', () => {
    expect(seen.arrived).toEqual(['rise', null]);
  });
  test('a block going out has its leave step, and cannot be reached while it goes', () => {
    expect(seen.going).toEqual([{ leave: 'fade', inert: true, hidden: 'true' }]);
  });
  test('and a plain block goes at once, and the leaving block is taken out at the end', () => {
    expect(seen.gone).toBe(0);
  });
});
