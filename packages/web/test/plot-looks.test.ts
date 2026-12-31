/** The numbers behind a plot's ends, tiles, squares, bands and shapes (0203), with no page. */
import { describe, expect, test } from 'bun:test';
import { scaleOf, seriesOf, shareOf } from '../src/blocks/plot-data.ts';
import { bandsOf, geometryOf, hundred, packed } from '../src/blocks/plot-shapes.ts';

describe('the ends of an axis', () => {
  test('a given most is where the axis ends, and no mark is written past it', () => {
    expect(scaleOf(0, 100, 0, 120).marks).toEqual([0, 50, 100, 120]);
    expect(scaleOf(0, 100, 0, 110).marks).toEqual([0, 50, 110]);
    expect(scaleOf(60, 90, 50).marks[0]).toBe(50);
  });

  test('a log scale goes by tens', () => {
    const scale = scaleOf(3, 800, undefined, undefined, true);
    expect(scale.marks).toEqual([1, 10, 100, 1000]);
    expect(shareOf(scale, 10)).toBeCloseTo(1 / 3);
  });
});

describe('the parts of a plot', () => {
  test('a series keeps what it says about its line and its bars', () => {
    expect(seriesOf([{ value: 'v', curve: 'smooth', thin: true, fall: 'data-8', dash: 'wavy' }])[0]).toMatchObject({ curve: 'smooth', thin: true, fall: 8, dash: undefined });
  });

  test('a hundred squares are shared out, all of them', () => {
    expect(hundred([1, 1, 1])).toEqual([34, 33, 33]);
    expect(hundred([0, 0])).toEqual([0, 0]);
  });

  test('a tile is as large as its value', () => {
    const tiles = packed([30, 10, 60, 0], 100, 100);
    expect(tiles.map(tile => (tile === undefined ? 0 : Math.round(tile.w * tile.h)))).toEqual([3000, 1000, 6000, 0]);
  });

  test('a shape is GeoJSON, or a feature that holds one', () => {
    const rings = [[[0, 0], [1, 0], [1, 1], [0, 0]]];
    expect(geometryOf({ type: 'Feature', geometry: { type: 'Polygon', coordinates: rings } })).toEqual({ rings, closed: true } as never);
    expect(geometryOf('not a shape')).toBeUndefined();
  });

  test('figures fall in four bands', () => {
    const bands = bandsOf([0, 100]);
    expect([0, 30, 60, 100].map(bands.of)).toEqual([0, 1, 2, 3]);
  });
});
