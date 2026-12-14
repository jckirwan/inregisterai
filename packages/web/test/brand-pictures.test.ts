import { beforeAll, describe, expect, test } from 'bun:test';
import { join } from 'node:path';

interface Picture { key: string; src: boolean; held: boolean }
type Seen = Record<'inA' | 'inB' | 'drawnOff' | 'shutSeen' | 'openSeen' | 'tuckedSeen' | 'tuckedOpen' | 'richSeen', Picture[]>;

let seen: Seen;
beforeAll(() => {
  const run = Bun.spawnSync(['bun', join(import.meta.dir, 'dom', 'brand-pictures.dom.ts')], { stdout: 'pipe', stderr: 'pipe' });
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  const lines = run.stdout.toString().trim().split('\n');
  seen = JSON.parse(lines[lines.length - 1] ?? '{}') as Seen;
});

/** The brand keys whose picture has its address. Every other picture holds it back. */
const given = (pictures: Picture[]): string[] => {
  expect(pictures.every(picture => picture.src !== picture.held)).toBe(true);
  return pictures.filter(picture => picture.src).map(picture => picture.key);
};

describe('an image with a picture for each brand holds the pictures its brand does not show (#134)', () => {
  test('only the picture of the brand in force has its address, so no hidden lazy picture waits for ever', () => {
    expect(given(seen.inA)).toEqual(['default']);
  });

  test('a newly chosen brand gives its picture its address', () => {
    expect(given(seen.inB)).toEqual(['b']);
  });

  test('a block drawn before it is on the page holds them once it is on', () => {
    expect(given(seen.drawnOff)).toEqual(['c']);
  });

  test('a picture held back by loads false gets its address when it may load, and only the brand in force', () => {
    expect(given(seen.shutSeen)).toEqual([]);
    expect(given(seen.openSeen)).toEqual(['b']);
  });

  test('in a hidden part the chosen brand waits until the part is shown', () => {
    expect(given(seen.tuckedSeen)).toEqual([]);
    expect(given(seen.tuckedOpen)).toEqual(['c']);
  });

  test('a picture in rich text is held the same way', () => {
    expect(given(seen.richSeen)).toEqual(['c']);
  });
});
