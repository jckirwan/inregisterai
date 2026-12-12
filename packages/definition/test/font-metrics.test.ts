import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { isReadableFont, readFontMetrics } from '../src/font-metrics.ts';

const FONTS = join(import.meta.dir, '..', '..', '..', 'node_modules', '@fontsource-variable');
const file = (path: string): Uint8Array => new Uint8Array(readFileSync(join(FONTS, path)));

describe('reading a font file for its metrics', () => {
  test('a WOFF2 file gives its units per em, ascent, descent, line gap and average width', () => {
    const metrics = readFontMetrics(file('figtree/files/figtree-latin-wght-normal.woff2'));
    expect(metrics?.unitsPerEm).toBe(1000);
    expect(metrics?.ascent).toBeGreaterThan(700);
    expect(metrics?.descent).toBeLessThan(0);
    expect(metrics?.lineGap).toBeGreaterThanOrEqual(0);
    expect(metrics?.avgWidth).toBeGreaterThan(300);
    expect(metrics?.avgWidth).toBeLessThan(700);
  });

  test('the average width is of real text, measured letter by letter, so a monospace font gives its one width', () => {
    expect(readFontMetrics(file('jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2'))?.avgWidth).toBe(600);
  });

  test('two fonts are measured the same way, so a serif and a sans of like size come out alike', () => {
    const serif = readFontMetrics(file('source-serif-4/files/source-serif-4-latin-wght-normal.woff2'));
    const sans = readFontMetrics(file('figtree/files/figtree-latin-wght-normal.woff2'));
    const ratio = (serif?.avgWidth ?? 0) / (sans?.avgWidth ?? 1);
    expect(ratio).toBeGreaterThan(0.85);
    expect(ratio).toBeLessThan(1.15);
  });

  test('every sample family can be read', () => {
    for (const path of ['archivo/files/archivo-latin-wdth-normal.woff2', 'big-shoulders-display/files/big-shoulders-display-latin-wght-normal.woff2', 'nunito-sans/files/nunito-sans-latin-wght-normal.woff2', 'source-serif-4/files/source-serif-4-latin-wght-normal.woff2', 'jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2']) {
      expect(readFontMetrics(file(path))?.unitsPerEm).toBeGreaterThan(0);
    }
  });

  test('a TrueType file is read too, so a system fallback can be measured', () => {
    const arial = '/System/Library/Fonts/Supplemental/Arial.ttf';
    if (!existsSync(arial)) return;
    const metrics = readFontMetrics(new Uint8Array(readFileSync(arial)));
    expect(metrics?.unitsPerEm).toBe(2048);
  });

  test('a variable font is measured at the weight and width it is drawn at, from its own variation tables', () => {
    const archivo = file('archivo/files/archivo-latin-wdth-normal.woff2');
    // Archivo's own default is heavier than 400, so a font is never measured at its default when it is drawn at another weight.
    const regular = readFontMetrics(archivo, { wght: 400 })?.avgWidth ?? 0;
    expect(regular).toBeLessThan(readFontMetrics(archivo)?.avgWidth ?? 0);
    const black = readFontMetrics(archivo, { wght: 900 })?.avgWidth ?? 0;
    const blackNarrow = readFontMetrics(archivo, { wght: 900, wdth: 75 })?.avgWidth ?? 0;
    // Measured in a browser on a line of English text: 900 is 1.1997 times as wide as 400, and 75% is 0.7738 of 100% at 900.
    expect(black / regular).toBeGreaterThan(1.16);
    expect(black / regular).toBeLessThan(1.24);
    expect(blackNarrow / black).toBeGreaterThan(0.74);
    expect(blackNarrow / black).toBeLessThan(0.81);
  });

  test('a weight or width outside what the font covers is held to its ends, and a font with no axes ignores them', () => {
    const archivo = file('archivo/files/archivo-latin-wdth-normal.woff2');
    expect(readFontMetrics(archivo, { wght: 2000 })?.avgWidth).toBeCloseTo(readFontMetrics(archivo, { wght: 900 })?.avgWidth ?? 0, 6);
    const arial = '/System/Library/Fonts/Supplemental/Arial.ttf';
    if (!existsSync(arial)) return;
    const bytes = new Uint8Array(readFileSync(arial));
    expect(readFontMetrics(bytes, { wght: 900 })?.avgWidth).toBe(readFontMetrics(bytes)?.avgWidth);
  });

  test('capitals are measured too, for headings set in capitals', () => {
    expect(readFontMetrics(file('jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2'))?.capsWidth).toBe(600);
    const figtree = readFontMetrics(file('figtree/files/figtree-latin-wght-normal.woff2'));
    expect(figtree?.capsWidth ?? 0).toBeGreaterThan((figtree?.avgWidth ?? 0) * 1.1);
  });

  test('anything that is not a font gives nothing, and never throws', () => {
    for (const bytes of [new Uint8Array(), new TextEncoder().encode('<html>wOF2</html>'), new TextEncoder().encode('wOF2'), new Uint8Array(48).fill(0xff)]) {
      expect(readFontMetrics(bytes)).toBeUndefined();
    }
  });

  test('a WOFF2 that claims a small size but holds more is refused, not cut short into something that reads', () => {
    const real = new Uint8Array(file('figtree/files/figtree-latin-wght-normal.woff2'));
    expect(readFontMetrics(real)).toBeDefined();
    new DataView(real.buffer).setUint32(16, 100);
    expect(readFontMetrics(real)).toBeUndefined();
    expect(isReadableFont(real)).toBe(false);
  });

  test('a WOFF2 bomb is refused at once, before anything is unpacked', () => {
    // 256 MB of zeros packs to a few hundred bytes. The header claims the size honestly, and it is over the cap.
    const packed = brotliCompressSync(Buffer.alloc(256 * 1024 * 1024), { params: { [constants.BROTLI_PARAM_QUALITY]: 5, [constants.BROTLI_PARAM_LGWIN]: 24 } });
    const head = Buffer.alloc(50);
    head.write('wOF2', 0, 'latin1');
    head.writeUInt32BE(256 * 1024 * 1024, 16);
    head.writeUInt16BE(1, 12);
    head.writeUInt32BE(packed.length, 20);
    head[48] = 1;
    head[49] = 1;
    const bomb = new Uint8Array(Buffer.concat([head, packed]));
    const start = performance.now();
    expect(readFontMetrics(bomb)).toBeUndefined();
    expect(isReadableFont(bomb)).toBe(false);
    expect(performance.now() - start).toBeLessThan(200);
  });
});

describe('isReadableFont: the structure of a font, whatever script it holds', () => {
  const folder = join(import.meta.dir, '..', '..', '..', 'definition', 'assets', 'files');
  test('every font file in the sample is readable, including the ones with no letters a to z', () => {
    const names = readdirSync(folder).filter(name => name.endsWith('.woff2'));
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(isReadableFont(new Uint8Array(readFileSync(join(folder, name)))), name).toBe(true);
  });

  test('a TrueType file is readable too, and nothing else is', () => {
    const arial = '/System/Library/Fonts/Supplemental/Arial.ttf';
    if (existsSync(arial)) expect(isReadableFont(new Uint8Array(readFileSync(arial)))).toBe(true);
    const real = new Uint8Array(file('figtree/files/figtree-latin-wght-normal.woff2'));
    for (const bytes of [new Uint8Array(), real.slice(0, 40), real.slice(0, real.length - 200), new TextEncoder().encode('<html>wOF2</html>'), new Uint8Array(200).fill(0xff)]) {
      expect(isReadableFont(bytes)).toBe(false);
    }
  });
});
