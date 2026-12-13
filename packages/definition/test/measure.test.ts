import { describe, expect, test } from 'bun:test';
import { composite, measureContrast, parseColour } from '../src/index.ts';

const rgb = (value: string): readonly number[] | undefined => parseColour(value)?.rgb;

describe('color-mix in srgb', () => {
  test('a colour mixed with transparent is that colour, see-through by its share', () => {
    const glow = parseColour('color-mix(in srgb, #00ffff 14%, transparent)');
    expect(glow?.rgb).toEqual([0, 255, 255]);
    expect(glow?.alpha).toBeCloseTo(0.14, 5);
  });

  test('two solid colours mix channel by channel, half and half when no share is given', () => {
    expect(parseColour('color-mix(in srgb, #000, #fff)')?.rgb).toEqual([128, 128, 128]);
    expect(parseColour('color-mix(in srgb, rgb(255 0 0) 25%, rgb(0 0 255))')?.rgb).toEqual([64, 0, 191]);
  });

  test('shares under one in all make the result see-through, and shares over one are scaled down', () => {
    expect(parseColour('color-mix(in srgb, red 20%, blue 20%)')?.alpha).toBeCloseTo(0.4, 5);
    expect(parseColour('color-mix(in srgb, red 100%, blue 100%)')?.rgb).toEqual([128, 0, 128]);
  });

  test('another space, a third colour or something not a colour cannot be read', () => {
    for (const value of ['color-mix(in oklab, red, blue)', 'color-mix(in srgb, red, blue, green)', 'color-mix(in srgb, linear-gradient(red, blue), blue)', 'color-mix(in srgb, red 120%x, blue)']) expect(parseColour(value)).toBeUndefined();
  });

  test('it is measured laid over the page, like any see-through colour', () => {
    const measured = measureContrast('#111a33', 'color-mix(in srgb, #2447f9 12%, transparent)', '#ffffff');
    expect(measured.kind).toBe('ratio');
  });
});

describe('parseColour', () => {
  test('hex in all four lengths', () => {
    expect(rgb('#fff')).toEqual([255, 255, 255]);
    expect(rgb('#1A2B3C')).toEqual([26, 43, 60]);
    expect(parseColour('#0000')?.alpha).toBe(0);
    expect(parseColour('#00000080')?.alpha).toBeCloseTo(0.5, 1);
  });

  test('rgb and rgba, old and new forms, numbers and percentages', () => {
    expect(rgb('rgb(10 20 30)')).toEqual([10, 20, 30]);
    expect(rgb('rgb(10, 20, 30)')).toEqual([10, 20, 30]);
    expect(rgb('rgb(100% 0% 50%)')).toEqual([255, 0, 128]);
    expect(parseColour('rgba(0, 0, 0, 0.25)')?.alpha).toBe(0.25);
    expect(parseColour('rgb(0 0 0 / 40%)')?.alpha).toBeCloseTo(0.4);
    expect(rgb('rgb(300 -4 0)')).toEqual([255, 0, 0]);
  });

  test('hsl and hsla, with angle units', () => {
    expect(rgb('hsl(0 100% 50%)')).toEqual([255, 0, 0]);
    expect(rgb('hsl(120deg, 100%, 25%)')).toEqual([0, 128, 0]);
    expect(rgb('hsl(0.5turn 100% 50%)')).toEqual([0, 255, 255]);
    expect(parseColour('hsla(240, 100%, 50%, 0.5)')?.alpha).toBe(0.5);
  });

  test('oklch and oklab', () => {
    expect(rgb('oklch(100% 0 0)')).toEqual([255, 255, 255]);
    expect(rgb('oklch(0 0 0)')).toEqual([0, 0, 0]);
    // Known values from the CSS Color 4 spec: oklch(62.8% 0.2577 29.23) is sRGB red.
    const red = rgb('oklch(0.628 0.2577 29.23)') as readonly number[];
    expect(red[0]).toBeGreaterThanOrEqual(253);
    expect(red[1]).toBeLessThanOrEqual(3);
    expect(rgb('oklab(1 0 0)')).toEqual([255, 255, 255]);
    const grey = rgb('oklab(0.5 0 0)') as readonly number[];
    expect(grey[0]).toBe(grey[1] as number);
    expect(parseColour('oklch(50% 0.1 200 / 0.3)')?.alpha).toBe(0.3);
  });

  test('names and transparent', () => {
    expect(rgb('rebeccapurple')).toEqual([102, 51, 153]);
    expect(rgb('White')).toEqual([255, 255, 255]);
    expect(parseColour('transparent')?.alpha).toBe(0);
  });

  test('things that are not one plain colour are undefined', () => {
    for (const value of ['var(--x)', 'linear-gradient(red, blue)', 'currentcolor', 'rgb(1 2)', 'rgb(a b c)', 'oklch(1 2)', '#12', 'notacolour']) {
      expect(parseColour(value)).toBeUndefined();
    }
  });
});

describe('composite', () => {
  test('half black over white is mid grey', () => {
    const result = composite({ rgb: [0, 0, 0], alpha: 0.5 }, { rgb: [255, 255, 255], alpha: 1 });
    expect(result.alpha).toBe(1);
    expect(result.rgb[0]).toBeGreaterThanOrEqual(127);
    expect(result.rgb[0]).toBeLessThanOrEqual(128);
  });
});

describe('measureContrast', () => {
  test('black on white is 21 in any format', () => {
    for (const black of ['#000', 'rgb(0 0 0)', 'hsl(0 0% 0%)', 'oklch(0 0 0)', 'black']) {
      const result = measureContrast(black, 'white');
      expect(result.kind === 'ratio' && result.ratio).toBeCloseTo(21, 5);
    }
  });

  test('see-through text is laid over the surface', () => {
    const result = measureContrast('rgb(0 0 0 / 50%)', '#ffffff');
    expect(result.kind === 'ratio' && result.ratio).toBeGreaterThan(3.9);
    expect(result.kind === 'ratio' && result.ratio).toBeLessThan(4.1);
  });

  test('a see-through surface is laid over the page', () => {
    const result = measureContrast('#000', 'rgb(255 255 255 / 0%)', '#ffffff');
    expect(result.kind === 'ratio' && result.ratio).toBeCloseTo(21, 5);
  });

  test('a see-through surface with no solid page cannot be measured', () => {
    expect(measureContrast('#000', 'rgb(255 255 255 / 50%)')).toEqual({ kind: 'see-through', values: ['rgb(255 255 255 / 50%)'] });
    expect(measureContrast('#000', 'rgb(255 255 255 / 50%)', 'rgb(0 0 0 / 50%)').kind).toBe('see-through');
  });

  test('a value that is not a colour is named', () => {
    expect(measureContrast('var(--x)', '#fff')).toEqual({ kind: 'not-a-colour', values: ['var(--x)'] });
  });
});
