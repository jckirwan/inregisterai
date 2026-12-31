import { describe, expect, test } from 'bun:test';
import { reach, spansOf, ticks } from '../src/blocks/plot-data.ts';
import type { Series } from '../src/blocks/plot-data.ts';

describe('the axis of a plot ends, whatever numbers it is given (0180)', () => {
  test('round steps that hold both ends', () => {
    expect(ticks(0, 100)).toEqual([0, 25, 50, 75, 100]);
    expect(ticks(0, 0.3)).toEqual([0, 0.1, 0.2, 0.3]);
    expect(ticks(5, 5)).toEqual([0, 2.5, 5, 7.5, 10]);
  });

  // Two moments in milliseconds a little apart, numbers past what a double tells apart, and the ends of what it holds.
  for (const [low, high] of [[1_790_000_000_000, 1_790_000_000_003], [1e16, 1e16 + 2], [-1e308, 1e308], [0, 5e-324], [1e300, 1e300]] as const) {
    test(`${low} to ${high} gives a few steps`, () => {
      const steps = ticks(low, high);
      expect(steps.length).toBeGreaterThan(0);
      expect(steps.length).toBeLessThan(20);
      expect(steps.every(Number.isFinite)).toBe(true);
      expect(new Set(steps).size).toBe(steps.length);
      expect(steps.at(-1)!).toBeGreaterThanOrEqual(high);
    });
  }

  test('a very long list has a lowest and a highest', () => {
    const series: Series[] = [{ value: 'v', kind: 'line', colour: 1, axis: 'start', stack: '', from: '', size: '' }];
    const rows = Array.from({ length: 300_000 }, (_, at) => ({ v: at }));
    expect(reach(series, spansOf(rows, series), 'start')).toEqual([0, 299_999]);
  });
});
