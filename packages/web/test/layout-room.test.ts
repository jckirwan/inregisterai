import { describe, expect, test } from 'bun:test';
import { areas, readSpans } from '../src/blocks/spans.ts';

/** Columns where each block says how many of twelve it takes (0208). The drawing itself is in layout-drawn.test.ts. */
describe('the spans of columns', () => {
  test('one for each block, starting again after the last, the same at every screen size unless it says', () => {
    const pattern = readSpans('8 4');
    expect(pattern?.map(item => item.map(one => one.span))).toEqual([[8, 8, 8, 8, 8, 8], [4, 4, 4, 4, 4, 4]]);
    expect(areas(pattern!, [], 3).map(cells => cells[0])).toEqual(['auto / auto / span 1 / span 8', 'auto / auto / span 1 / span 4', 'auto / auto / span 1 / span 8']);
  });

  test('a span by screen size holds from that size up', () => {
    expect(readSpans('12,md:4')?.[0]?.map(one => one.span)).toEqual([12, 12, 4, 4, 4, 4]);
  });

  test('an offset leaves columns empty, and the next row starts where it does not fit', () => {
    expect(areas(readSpans('2+6 6')!, [], 2).map(cells => cells[0])).toEqual(['1 / 3 / span 1 / span 6', '2 / 1 / span 1 / span 6']);
  });

  test('a block may span rows', () => {
    expect(areas(readSpans('6')!, [2, 1], 2)[0]?.[0]).toBe('auto / auto / span 2 / span 6');
  });

  test('what does not fit in twelve is not read', () => {
    expect(readSpans('13')).toBeUndefined();
    expect(readSpans('8+6')).toBeUndefined();
    expect(readSpans('md:x')).toBeUndefined();
    expect(readSpans('')).toBeUndefined();
  });
});
