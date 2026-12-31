import { describe, expect, test } from 'bun:test';
import { closedPeriods, codeOf, readPeriod } from '../src/blocks/periods.ts';
import { settle, share, valueAt } from '../src/blocks/dial.ts';

describe('periods of a grid (0202)', () => {
  test('a period is read and written in its own form', () => {
    expect([readPeriod('2026-Q4', 'quarter'), readPeriod('2026-12-07', 'month'), readPeriod('2027', 'year'), readPeriod('2027', 'decade')]).toEqual(['2026-10-01', '2026-12-01', '2027-01-01', '2020-01-01']);
    expect([codeOf('2026-10-01', 'quarter'), codeOf('2026-12-01', 'month'), codeOf('2020-01-01', 'decade')]).toEqual(['2026-Q4', '2026-12', '2020']);
  });

  test('a period is closed only where closed days cover all of it', () => {
    expect(closedPeriods([{ date: '2026-01-15', to: '2026-03-31', reason: 'Closed' }], 'month')).toEqual([{ date: '2026-02-01', to: '2026-03-01', reason: 'Closed' }]);
    expect(closedPeriods([{ date: '2026-02-03', reason: 'Closed' }], 'month')).toEqual([]);
  });
});

describe("a dial's numbers (0202)", () => {
  test('an angle comes round and a line stops at its ends', () => {
    const round = { min: 0, max: 359, step: 1, wrap: true };
    expect([settle(360, round), settle(-1, round), share(90, round), valueAt(0.5, round)]).toEqual([0, 359, 0.25, 180]);
    expect(settle(120, { min: 0, max: 100, step: 5, wrap: false })).toBe(100);
  });

  test('a clock of twelve has twelve at the top', () => {
    const hours = { min: 1, max: 12, step: 1, wrap: true };
    expect([share(12, hours), share(3, hours), valueAt(0, hours), valueAt(0.25, hours)]).toEqual([0, 0.25, 12, 3]);
  });
});
