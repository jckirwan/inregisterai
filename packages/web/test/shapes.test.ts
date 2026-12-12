import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

type Seen = Record<string, string[]>;
let seen: Seen = {};

beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'shapes.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  const lines = run.stdout.toString().trim().split('\n');
  expect(run.stderr.toString()).not.toContain('error');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
});

describe('pictures take steps for shape, corner and width', () => {
  test('an avatar takes a width and a corner step', () => {
    expect(seen['avatar']).toContain('ir-width-thumb');
    expect(seen['avatar']).toContain('ir-round-card');
    expect(seen['avatar']).not.toContain('size-ir-avatar');
  });
  test('an avatar with no step keeps the brand avatar size and shape', () => {
    expect(seen['plainAvatar']).toContain('size-ir-avatar');
    expect(seen['plainAvatar']).toContain('rounded-ir-avatar');
  });
  test('a picture avatar takes the step too', () => {
    expect(seen['photo']).toContain('ir-width-icon');
  });
  test('a ratio box takes a ratio and a corner, and the cap reads the ratio', () => {
    expect(seen['box']).toContain('ir-ratio-portrait');
    expect(seen['box']).toContain('ir-round-card');
    expect(seen['box']?.some(one => one.includes('--ir-ratio'))).toBe(true);
  });
  test('a ratio box with no step is wide', () => {
    expect(seen['plainBox']).toContain('ir-ratio-wide');
  });
  test('a video takes a ratio, a fit and a corner', () => {
    expect(seen['video']).toContain('ir-ratio-square');
    expect(seen['video']).toContain('object-cover');
    expect(seen['video']).toContain('ir-round-none');
  });
  test('a typed-in width writes no class', () => {
    expect((seen['typed'] ?? []).filter(one => one.startsWith('ir-width'))).toEqual([]);
  });
});
