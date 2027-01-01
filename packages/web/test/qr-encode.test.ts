import { describe, expect, test } from 'bun:test';
import { checkBytes, qrModules } from '../src/blocks/qr-encode.ts';

describe('the modules of a QR code', () => {
  test('the error correction bytes are those of the worked example for version 1, level M', () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(checkBytes(data, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });
  test('the smallest size that holds the value is used', () => {
    expect(qrModules('a')).toHaveLength(21);
    expect(qrModules('a'.repeat(14))).toHaveLength(21);
    expect(qrModules('a'.repeat(15))).toHaveLength(25);
    expect(qrModules('a'.repeat(3000))).toBeUndefined();
  });
  test('the three finders and the timing lines are where a camera looks', () => {
    const grid = qrModules('an address to open')!;
    const size = grid.length;
    for (const [x, y] of [[0, 0], [size - 7, 0], [0, size - 7]] as const) {
      for (let i = 0; i < 7; i += 1) expect([grid[y]![x + i], grid[y + 6]![x + i], grid[y + i]![x], grid[y + i]![x + 6]]).toEqual([true, true, true, true]);
      expect([grid[y + 1]![x + 1], grid[y + 3]![x + 3]]).toEqual([false, true]);
    }
    for (let i = 8; i < size - 8; i += 1) expect([grid[6]![i], grid[i]![6]]).toEqual([i % 2 === 0, i % 2 === 0]);
    expect(grid[size - 8]![8]).toBe(true);
  });
});

describe('each error correction level', () => {
  // The most bytes the largest code holds at each level, as the standard's table of sizes gives it.
  for (const [level, most] of [['low', 2953], ['medium', 2331], ['quarter', 1663], ['high', 1273]] as const) {
    test(`${level} holds ${most} bytes and no more`, () => {
      expect(qrModules('a'.repeat(most), level)?.length).toBe(177);
      expect(qrModules('a'.repeat(most + 1), level)).toBeUndefined();
    });
  }
});
