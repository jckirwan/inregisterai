import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadDefinition } from '../src/load.ts';
import { brandFont, fallbackFace, firstFamily, fontMetrics } from '../src/fonts.ts';
import { FALLBACK_FONTS } from '../src/font-metrics.ts';

const SAMPLE = loadDefinition(join(import.meta.dir, '..', '..', '..', 'definition'));

describe('fonts in the sample', () => {
  test('every brand draws its headings and body text in a registered font, on every device', () => {
    for (const brand of Object.keys(SAMPLE.brands)) {
      expect(brandFont(SAMPLE, brand, 'heading')).toBeDefined();
      expect(brandFont(SAMPLE, brand, 'body')).toBeDefined();
    }
  });

  test('code is drawn in a registered font too', () => {
    expect(brandFont(SAMPLE, 'a', 'code')).toBe('jetbrains-mono');
  });

  test('every face names a stored WOFF2 file whose name is the hash of its bytes', () => {
    expect(Object.keys(SAMPLE.fonts).length).toBeGreaterThan(0);
    for (const font of Object.values(SAMPLE.fonts)) {
      expect(font.faces.length).toBeGreaterThan(0);
      for (const face of font.faces) {
        const stored = SAMPLE.assetFiles[face.file];
        expect(stored).toBeDefined();
        const bytes = readFileSync(stored?.path ?? '');
        expect(bytes.subarray(0, 4).toString('latin1')).toBe('wOF2');
        expect(createHash('sha256').update(bytes).digest('hex')).toBe(face.file);
      }
    }
  });

  test('every font can be measured from its own file', () => {
    for (const name of Object.keys(SAMPLE.fonts)) expect(fontMetrics(SAMPLE, name)?.unitsPerEm).toBeGreaterThan(0);
  });
});

describe('a font stack', () => {
  test('its first family is read without quotes', () => {
    expect(firstFamily('"Figtree", "Avenir Next", sans-serif')).toBe('Figtree');
    expect(firstFamily("'Source Serif 4', serif")).toBe('Source Serif 4');
    expect(firstFamily('Georgia, serif')).toBe('Georgia');
    expect(firstFamily('')).toBeUndefined();
  });

  test('a stack that starts with a font nobody registered names no font', () => {
    const def = { ...SAMPLE, brands: { x: { '--font-body': 'Georgia, serif' } } };
    expect(brandFont(def, 'x', 'body')).toBeUndefined();
  });
});

describe('the fallback face', () => {
  test('a font measured like its fallback needs no adjusting', () => {
    const face = fallbackFace(FALLBACK_FONTS.sans.metrics, 'sans');
    expect(face.local).toBe('Arial');
    expect(face.sizeAdjust).toBeCloseTo(1, 6);
    expect(face.ascentOverride).toBeCloseTo(1854 / 2048, 6);
    expect(face.descentOverride).toBeCloseTo(434 / 2048, 6);
    expect(face.lineGapOverride).toBeCloseTo(67 / 2048, 6);
  });

  test('a wider font makes the fallback larger, and its line metrics shrink to match', () => {
    const wider = { unitsPerEm: 1000, ascent: 950, descent: -250, lineGap: 0, avgWidth: 552, capsWidth: 700 };
    const face = fallbackFace(wider, 'sans');
    const ratio = 552 / 1000 / (FALLBACK_FONTS.sans.metrics.avgWidth / 2048);
    expect(face.sizeAdjust).toBeCloseTo(ratio, 6);
    expect(face.ascentOverride).toBeCloseTo(0.95 / ratio, 6);
    expect(face.descentOverride).toBeCloseTo(0.25 / ratio, 6);
    expect(face.lineGapOverride).toBe(0);
  });

  test('every sample font gets a fallback within sane bounds', () => {
    for (const [name, font] of Object.entries(SAMPLE.fonts)) {
      const face = fallbackFace(fontMetrics(SAMPLE, name)!, font.fallback);
      // A very narrow display face, such as Big Shoulders Display, is drawn much smaller in its fallback.
      expect(face.sizeAdjust).toBeGreaterThan(0.5);
      expect(face.sizeAdjust).toBeLessThan(1.25);
    }
  });
});
