import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Counted {
  stable: { subscribes: number; fetches: number; status: string };
  failed: { fetches: number; status: string };
}

let counted: Counted;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'use-query.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error:');
  counted = JSON.parse(lines[lines.length - 1] ?? '{}') as Counted;
}, 60_000);

describe('the React adapter keeps a stable subscription (#88, #87)', () => {
  test('a component drawn again 100 times, with a new input object each time, subscribes once and fetches once', () => {
    expect(counted.stable).toEqual({ subscribes: 1, fetches: 1, status: 'ready' });
  });

  test('a failed call is fetched once, however many components mount after it failed', () => {
    expect(counted.failed.fetches).toBe(1);
    expect(counted.failed.status).toBe('failed');
  });
});
