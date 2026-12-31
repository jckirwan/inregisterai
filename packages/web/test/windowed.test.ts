import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { Strip } from '../src/blocks/windowed.ts';

let seen: Record<string, unknown>;

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'windowed.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Record<string, unknown>;
}, 60_000);

describe('long rows (0213)', () => {
  test('the first rows, the last, the chosen one and a row asked for are picked', () => {
    const strip = new Strip(() => {});
    strip.asked = 700;
    const picked = strip.pick(1000, [500]);
    expect(picked.slice(0, 3)).toEqual([0, 1, 2]);
    expect(picked.slice(-3)).toEqual([500, 700, 999]);
    expect(picked.length).toBe(33);
  });

  test('printing picks every row', () => {
    const strip = new Strip(() => {});
    strip.all = true;
    expect(strip.pick(100).length).toBe(100);
  });

  test('a long tree mounts some rows and says where each stands', () => {
    expect(seen['mounted']).toBeLessThan(80);
    expect(seen['last']).toEqual(['5000', '5000']);
  });

  test('a long table says its whole length and each row’s place, with one empty row for the rows left out', () => {
    expect(seen['table']).toEqual([31, '1001', '1001', 1]);
  });

  test('End and typing reach rows that were not mounted', () => {
    expect(seen['end']).toBe('Row 4999');
    expect(seen['typed']).toBe('Zebra');
  });
});
