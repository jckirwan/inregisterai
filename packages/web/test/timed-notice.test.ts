import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

let seen: Record<string, any> = {};

beforeAll(() => {
  const spawned = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'timed-notice.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = spawned.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] || '{}') as Record<string, any>;
  if (seen.errors === undefined) throw new Error(spawned.stderr.toString());
}, 120_000);

test('nothing is said on the console', () => {
  expect(seen.errors).toEqual([]);
});

describe('a notice whose time runs down (WCAG 2.2.1)', () => {
  test('has a bar, a button that pauses and one that closes', () => {
    expect(seen.running.bars).toBe(1);
    expect(seen.running.buttons).toContain('Pause');
    expect(seen.running.buttons).toContain('Dismiss');
  });

  test('says Resume on the same button once paused, so focus stays', () => {
    expect(seen.held.buttons).toContain('Resume');
    expect(seen.same).toBe(true);
  });

  test('with stay until-closed draws no bar and no Pause, only the close button', () => {
    expect(seen.kept).toEqual({ buttons: ['Dismiss'], bars: 0 });
  });
});
