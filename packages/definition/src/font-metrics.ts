import { brotliDecompressSync } from 'node:zlib';

/**
 * The measurements of a font that decide how much room its text takes: how many units make an em, how far letters
 * rise above and fall below the line (in the font's own units), the gap it asks for between lines, and the average
 * width of a character in English text. A fallback font is sized and shifted with these so that the page does not move when the real
 * font arrives.
 */
export interface FontMetrics {
  readonly unitsPerEm: number;
  readonly ascent: number;
  /** Below the line, so a negative number. */
  readonly descent: number;
  readonly lineGap: number;
  readonly avgWidth: number;
}

/**
 * The measurements of the local fonts a fallback face is drawn over, read from the fonts themselves with
 * `readFontMetrics` (Arial.ttf, Times New Roman.ttf and Courier New.ttf as macOS ships them). Run
 * `bun packages/definition/test/measure-fallbacks.ts` to measure them again.
 */
export const FALLBACK_FONTS = {
  sans: { local: 'Arial', metrics: { unitsPerEm: 2048, ascent: 1854, descent: -434, lineGap: 67, avgWidth: 904.818 } },
  serif: { local: 'Times New Roman', metrics: { unitsPerEm: 2048, ascent: 1825, descent: -443, lineGap: 87, avgWidth: 819.647 } },
  mono: { local: 'Courier New', metrics: { unitsPerEm: 2048, ascent: 1705, descent: -615, lineGap: 0, avgWidth: 1229 } },
} as const satisfies Record<string, { local: string; metrics: FontMetrics }>;

/** The tables WOFF2 names by number rather than by tag, in the order the format gives them. */
const KNOWN_TAGS = [
  'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT',
  'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH',
  'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar',
  'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill',
] as const;

const WANTED = ['head', 'hhea', 'cmap', 'hmtx'] as const;
type Tables = Partial<Record<(typeof WANTED)[number], DataView>> & { hmtxTransformed?: boolean };

/**
 * How often each lowercase letter and the space come up in English text, per thousand characters. The average width
 * of a font is the width of its letters weighted by these, so it measures text as a page shows it, and two fonts
 * measured this way can be compared.
 */
const LETTER_WEIGHTS: Readonly<Record<string, number>> = {
  ' ': 180, a: 67, b: 12, c: 23, d: 35, e: 104, f: 18, g: 17, h: 50, i: 57, j: 1, k: 6, l: 33, m: 20,
  n: 55, o: 62, p: 16, q: 1, r: 49, s: 52, t: 74, u: 23, v: 8, w: 19, x: 1, y: 16, z: 1,
};

function tag(bytes: Uint8Array, at: number): string {
  return String.fromCharCode(bytes[at] ?? 0, bytes[at + 1] ?? 0, bytes[at + 2] ?? 0, bytes[at + 3] ?? 0);
}

/** WOFF2's variable-length number: seven bits a byte, high bit says another byte follows, at most five bytes. */
function base128(bytes: Uint8Array, at: { offset: number }): number {
  let value = 0;
  for (let i = 0; i < 5; i += 1) {
    const byte = bytes[at.offset];
    if (byte === undefined) throw new RangeError('end of data');
    at.offset += 1;
    if (i === 0 && byte === 0x80) throw new RangeError('leading zero');
    if (value & 0xfe000000) throw new RangeError('too large');
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) return value;
  }
  throw new RangeError('too long');
}

function woff2Tables(bytes: Uint8Array): Tables | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 48 || tag(bytes, 4) === 'ttcf') return undefined;
  const numTables = view.getUint16(12);
  const compressedLength = view.getUint32(20);
  const at = { offset: 48 };
  const entries: { tag: string; length: number; transformed: boolean }[] = [];
  for (let i = 0; i < numTables; i += 1) {
    const flags = bytes[at.offset];
    if (flags === undefined) return undefined;
    at.offset += 1;
    let name: string;
    if ((flags & 0x3f) === 63) {
      name = tag(bytes, at.offset);
      at.offset += 4;
    } else {
      const known = KNOWN_TAGS[flags & 0x3f];
      if (known === undefined) return undefined;
      name = known;
    }
    const version = (flags >> 6) & 3;
    const origLength = base128(bytes, at);
    // glyf and loca are transformed unless their version is 3; every other table is transformed when its version is not 0.
    const transformed = name === 'glyf' || name === 'loca' ? version !== 3 : version !== 0;
    const length = transformed ? base128(bytes, at) : origLength;
    entries.push({ tag: name, length, transformed });
  }
  if (at.offset + compressedLength > bytes.length) return undefined;
  const data = new Uint8Array(brotliDecompressSync(bytes.subarray(at.offset, at.offset + compressedLength)));
  const tables: Tables = {};
  let offset = 0;
  for (const entry of entries) {
    if ((WANTED as readonly string[]).includes(entry.tag) && offset + entry.length <= data.length) {
      tables[entry.tag as (typeof WANTED)[number]] = new DataView(data.buffer, data.byteOffset + offset, entry.length);
      if (entry.tag === 'hmtx') tables.hmtxTransformed = entry.transformed;
    }
    offset += entry.length;
  }
  return tables;
}

function sfntTables(bytes: Uint8Array): Tables {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tables: Tables = {};
  const numTables = view.getUint16(4);
  for (let i = 0; i < numTables; i += 1) {
    const record = 12 + i * 16;
    if (record + 16 > bytes.length) break;
    const name = tag(bytes, record);
    const offset = view.getUint32(record + 8);
    const length = view.getUint32(record + 12);
    if ((WANTED as readonly string[]).includes(name) && offset + length <= bytes.length) {
      tables[name as (typeof WANTED)[number]] = new DataView(bytes.buffer, bytes.byteOffset + offset, length);
    }
  }
  return tables;
}

/** The glyph a font draws for a character, from its `cmap` (format 4 or 12, Unicode). Nothing when it has none. */
function glyphFinder(cmap: DataView): ((code: number) => number) | undefined {
  const count = cmap.getUint16(2);
  let best: { offset: number; format: number } | undefined;
  for (let i = 0; i < count; i += 1) {
    const platform = cmap.getUint16(4 + i * 8);
    const encoding = cmap.getUint16(6 + i * 8);
    const offset = cmap.getUint32(8 + i * 8);
    if (!(platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10)))) continue;
    if (offset + 2 > cmap.byteLength) continue;
    const format = cmap.getUint16(offset);
    if (format === 12 || (format === 4 && best === undefined)) best = { offset, format };
  }
  if (best === undefined) return undefined;
  const at = best.offset;
  if (best.format === 12) {
    const groups = cmap.getUint32(at + 12);
    return code => {
      for (let g = 0; g < groups; g += 1) {
        const start = cmap.getUint32(at + 16 + g * 12);
        const end = cmap.getUint32(at + 20 + g * 12);
        if (code >= start && code <= end) return cmap.getUint32(at + 24 + g * 12) + (code - start);
      }
      return 0;
    };
  }
  const segments = cmap.getUint16(at + 6) / 2;
  const ends = at + 14;
  const starts = ends + segments * 2 + 2;
  const deltas = starts + segments * 2;
  const rangeOffsets = deltas + segments * 2;
  return code => {
    for (let s = 0; s < segments; s += 1) {
      if (code > cmap.getUint16(ends + s * 2)) continue;
      const start = cmap.getUint16(starts + s * 2);
      if (code < start) return 0;
      const delta = cmap.getInt16(deltas + s * 2);
      const rangeOffset = cmap.getUint16(rangeOffsets + s * 2);
      if (rangeOffset === 0) return (code + delta) & 0xffff;
      const glyph = cmap.getUint16(rangeOffsets + s * 2 + rangeOffset + (code - start) * 2);
      return glyph === 0 ? 0 : (glyph + delta) & 0xffff;
    }
    return 0;
  };
}

/** The width of English text in this font, per character, letter by letter from `hmtx`. */
function textWidth(tables: Tables, hhea: DataView): number | undefined {
  const { cmap, hmtx } = tables;
  if (cmap === undefined || hmtx === undefined || hhea.byteLength < 36) return undefined;
  const glyphOf = glyphFinder(cmap);
  if (glyphOf === undefined) return undefined;
  const metricsCount = hhea.getUint16(34);
  // A transformed hmtx (WOFF2) starts with one flags byte, then the same advance widths.
  const start = tables.hmtxTransformed === true ? 1 : 0;
  const stride = tables.hmtxTransformed === true ? 2 : 4;
  if (metricsCount === 0 || start + metricsCount * stride > hmtx.byteLength) return undefined;
  const advance = (glyph: number): number => hmtx.getUint16(start + Math.min(glyph, metricsCount - 1) * stride);
  let total = 0;
  let weights = 0;
  for (const [letter, weight] of Object.entries(LETTER_WEIGHTS)) {
    const glyph = glyphOf(letter.charCodeAt(0));
    if (glyph === 0) return undefined;
    total += advance(glyph) * weight;
    weights += weight;
  }
  return total / weights;
}

/**
 * Reads a font's metrics from a WOFF2, TrueType or OpenType file. Anything else, or a file that is cut short, gives
 * nothing: it never throws, because the bytes may come from anyone.
 */
export function readFontMetrics(bytes: Uint8Array): FontMetrics | undefined {
  try {
    if (bytes.length < 12) return undefined;
    const signature = tag(bytes, 0);
    const tables = signature === 'wOF2' ? woff2Tables(bytes) : signature === '\u0000\u0001\u0000\u0000' || signature === 'OTTO' || signature === 'true' ? sfntTables(bytes) : undefined;
    if (tables === undefined) return undefined;
    const { head, hhea } = tables;
    if (head === undefined || hhea === undefined || head.byteLength < 20 || hhea.byteLength < 10) return undefined;
    const unitsPerEm = head.getUint16(18);
    if (unitsPerEm < 16 || unitsPerEm > 16384) return undefined;
    // hhea's numbers, as most browsers use them for line height.
    const avgWidth = textWidth(tables, hhea);
    if (avgWidth === undefined) return undefined;
    return { unitsPerEm, ascent: hhea.getInt16(4), descent: hhea.getInt16(6), lineGap: hhea.getInt16(8), avgWidth };
  } catch {
    return undefined;
  }
}
