/** The floors of a calendar's own colours (0179): held where a brand sets one, and said once. */
import { describe, expect, setDefaultTimeout, test } from 'bun:test';
import { applyOverlay, check } from '../src/index.ts';
import { codes, SAMPLE, WHOLE_CHECK_LIMIT } from './helpers.ts';

setDefaultTimeout(WHOLE_CHECK_LIMIT);

const set = (tokens: Record<string, string>) => check(applyOverlay(SAMPLE, { brands: { b: tokens } }, 'day.css'));

describe('the colours of a calendar day', () => {
  test('a readable set passes', () => {
    expect(set({ '--day-picked-surface': '#111a34', '--day-picked-text': '#fdfdfe', '--day-picked-line': '#111a34', '--day-today-line': '#111a34' })).toEqual([]);
  });

  test('a number that cannot be read on its picked fill is refused', () => {
    expect(codes(set({ '--day-picked-surface': '#111a34', '--day-picked-text': '#222222' }))).toEqual(['IR505']);
  });

  test('a band, a tint and a ring that cannot be seen are refused', () => {
    expect(codes(set({ '--day-range-surface': '#222222' }))).toContain('IR505');
    expect(codes(set({ '--day-weekend-surface': '#222222' }))).toContain('IR505');
    expect(set({ '--day-today-line': '#fefefe' }).length).toBeGreaterThan(0);
  });

  test("a range's edge, a closed day and a weekend's number that cannot be seen are refused", () => {
    for (const name of ['--day-range-line', '--day-refused-text', '--day-weekend-text']) expect(codes(set({ [name]: '#fefefe' }))).toContain('IR505');
  });

  test('a day may not be smaller than a target', () => {
    expect(set({ '--day-size': '20px' }).length).toBeGreaterThan(0);
  });
});

describe("a tree's chosen row", () => {
  test('a weight under 600 needs the bar, and the bar must be seen', () => {
    expect(codes(set({ '--tree-selected-weight': '500' }))).toEqual(['IR560']);
    expect(set({ '--tree-selected-weight': '500', '--tree-selected-mark': '#111a34' })).toEqual([]);
    expect(set({ '--tree-selected-weight': '700' })).toEqual([]);
    expect(codes(set({ '--tree-selected-mark': '#fefefe' }))).toEqual(['IR505']);
  });
});

describe("today's circle in a schedule", () => {
  test('its number is readable and the circle is seen', () => {
    expect(set({ '--schedule-today-surface': '#1f4fa8', '--schedule-today-text': '#ffffff' })).toEqual([]);
    expect(codes(set({ '--schedule-today-surface': '#eeeeee' }))).toContain('IR505');
  });
});

describe('a clock face with a fill', () => {
  test('its numbers and its hand must be seen on it', () => {
    expect(set({ '--dial-surface': '#eeeeee' })).toEqual([]);
    expect(codes(set({ '--dial-surface': '#222222' }))).toContain('IR505');
  });
});
