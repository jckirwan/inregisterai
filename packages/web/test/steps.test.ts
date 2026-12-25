import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, unknown> & { errors: string[] };

beforeAll(() => {
  // The DOM is set up in a process of its own, so the other tests keep their light stand-ins.
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'steps.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as typeof seen;
  if (seen.errors === undefined) throw new Error(run.stderr.toString());
}, 60_000);

describe('several steps for one event, in the live runtime', () => {
  test('steps run in the order written', () => {
    expect(seen['open']).toEqual({ order: ['team.opened open=0'], open: 1 });
  });

  test('a step after an action waits until the action has worked', () => {
    expect(seen['save']).toEqual({
      during: { order: ['team.save open=1'], saved: false, open: 1 },
      // The set ran before the raise, so the event carries the new value; the close ran last.
      after: { order: ['team.save open=1', 'team.heard {"saved":true} open=1'], open: 0 },
    });
  });

  test('an action that fails stops the steps after it', () => {
    expect(seen['failed']).toEqual({ order: ['team.save open=1'], open: 1 });
  });

  test('only the action that failed is said on the console', () => {
    expect(seen.errors).toEqual(['InRegisterAi: the action "team.save" failed: Error: refused']);
  });
});
