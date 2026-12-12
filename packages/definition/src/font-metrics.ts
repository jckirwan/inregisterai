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
  /** The same for text set in capitals, as a heading with `text-transform: uppercase` is. */
  readonly capsWidth: number;
}

/**
 * The measurements of the local fonts a fallback face is drawn over, read from the fonts themselves with
 * `readFontMetrics` (Arial.ttf, Times New Roman.ttf and Courier New.ttf as macOS ships them) and their italics (Arial Italic.ttf and so on). Run
 * `bun packages/definition/test/measure-fallbacks.ts` to measure them again.
 */
export const FALLBACK_FONTS = {
  sans: { local: 'Arial', metrics: { unitsPerEm: 2048, ascent: 1854, descent: -434, lineGap: 67, avgWidth: 904.818, capsWidth: 1220.871 }, italic: { local: 'Arial Italic', metrics: { unitsPerEm: 2048, ascent: 1854, descent: -434, lineGap: 67, avgWidth: 904.818, capsWidth: 1220.871 } } },
  serif: { local: 'Times New Roman', metrics: { unitsPerEm: 2048, ascent: 1825, descent: -443, lineGap: 87, avgWidth: 819.647, capsWidth: 1187.227 }, italic: { local: 'Times New Roman Italic', metrics: { unitsPerEm: 2048, ascent: 1825, descent: -443, lineGap: 87, avgWidth: 822.849, capsWidth: 1129.782 } } },
  mono: { local: 'Courier New', metrics: { unitsPerEm: 2048, ascent: 1705, descent: -615, lineGap: 0, avgWidth: 1229, capsWidth: 1229 }, italic: { local: 'Courier New Italic', metrics: { unitsPerEm: 2048, ascent: 1705, descent: -615, lineGap: 0, avgWidth: 1229, capsWidth: 1229 } } },
} as const satisfies Record<string, { local: string; metrics: FontMetrics; italic: { local: string; metrics: FontMetrics } }>;

/** The tables WOFF2 names by number rather than by tag, in the order the format gives them. */
const KNOWN_TAGS = [
  'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT',
  'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH',
  'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar',
  'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill',
] as const;

/**
 * The most a font file may unpack to. A WOFF2 states its unpacked size in its header and brotli can turn a few hundred
 * bytes into gigabytes, so the stated size is checked against this before anything is unpacked, and the unpacking is
 * stopped at the stated size.
 */
const MAX_UNPACKED_BYTES = 32 * 1024 * 1024;

const WANTED = ['head', 'hhea', 'cmap', 'hmtx', 'fvar', 'avar', 'HVAR'] as const;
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
  const totalSfntSize = view.getUint32(16);
  if (totalSfntSize > MAX_UNPACKED_BYTES) return undefined;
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
  // Stops at the size the header states, so a body that unpacks to more is refused (it throws), never cut short.
  const data = new Uint8Array(brotliDecompressSync(bytes.subarray(at.offset, at.offset + compressedLength), { maxOutputLength: Math.max(1, totalSfntSize) }));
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
  if (bytes.length < 12) return {};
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

/** Where on a variable font's axes to measure it: its weight (`wght`) and width (`wdth`, in percent), as CSS gives them. */
export interface FontInstance {
  readonly wght?: number;
  readonly wdth?: number;
}

const f2dot14 = (view: DataView, at: number): number => view.getInt16(at) / 16384;

/**
 * The instance as the font's own coordinates, each from -1 to 1: placed between the axis's least, default and most
 * (`fvar`), then bent by the font's own map (`avar`) when it has one. Axes the instance does not name stay at 0.
 */
function normalisedCoordinates(fvar: DataView, avar: DataView | undefined, instance: FontInstance): number[] {
  const axesAt = fvar.getUint16(4);
  const axisCount = fvar.getUint16(8);
  const axisSize = fvar.getUint16(10);
  const coords: number[] = [];
  for (let axis = 0; axis < axisCount; axis += 1) {
    const at = axesAt + axis * axisSize;
    const tagName = String.fromCharCode(fvar.getUint8(at), fvar.getUint8(at + 1), fvar.getUint8(at + 2), fvar.getUint8(at + 3));
    const least = fvar.getInt32(at + 4) / 65536;
    const standard = fvar.getInt32(at + 8) / 65536;
    const most = fvar.getInt32(at + 12) / 65536;
    const asked = tagName === 'wght' ? instance.wght : tagName === 'wdth' ? instance.wdth : undefined;
    const value = Math.min(most, Math.max(least, asked ?? standard));
    coords.push(value < standard ? (standard === least ? 0 : (value - standard) / (standard - least)) : value > standard ? (most === standard ? 0 : (value - standard) / (most - standard)) : 0);
  }
  if (avar === undefined) return coords;
  let at = 8;
  for (let axis = 0; axis < Math.min(axisCount, avar.getUint16(6)); axis += 1) {
    const count = avar.getUint16(at);
    at += 2;
    const from = (i: number): number => f2dot14(avar, at + i * 4);
    const to = (i: number): number => f2dot14(avar, at + i * 4 + 2);
    const value = coords[axis] ?? 0;
    for (let i = 1; i < count; i += 1) {
      if (value <= from(i)) {
        const span = from(i) - from(i - 1);
        coords[axis] = span === 0 ? to(i) : to(i - 1) + ((value - from(i - 1)) / span) * (to(i) - to(i - 1));
        break;
      }
    }
    at += count * 4;
  }
  return coords;
}

/**
 * How much each glyph's advance width changes at these coordinates, from `HVAR`: a store of deltas, each weighted by
 * how near the instance is to the region it belongs to.
 */
function advanceDeltas(hvar: DataView, coords: readonly number[]): (glyph: number) => number {
  const store = hvar.getUint32(4);
  const mapping = hvar.getUint32(8);
  const regionList = store + hvar.getUint32(store + 2);
  const axisCount = hvar.getUint16(regionList);
  const regionCount = hvar.getUint16(regionList + 2);
  const scalars: number[] = [];
  for (let region = 0; region < regionCount; region += 1) {
    let scalar = 1;
    for (let axis = 0; axis < axisCount; axis += 1) {
      const at = regionList + 4 + (region * axisCount + axis) * 6;
      const [start, peak, end] = [f2dot14(hvar, at), f2dot14(hvar, at + 2), f2dot14(hvar, at + 4)];
      const value = coords[axis] ?? 0;
      if (peak === 0 || start > peak || peak > end || (start < 0 && end > 0) || value === peak) continue;
      if (value <= start || value >= end) {
        scalar = 0;
        break;
      }
      scalar *= value < peak ? (value - start) / (peak - start) : (end - value) / (end - peak);
    }
    scalars.push(scalar);
  }
  const dataCount = hvar.getUint16(store + 6);
  const dataAt = (outer: number): number => store + hvar.getUint32(store + 8 + outer * 4);
  const deltaFor = (outer: number, inner: number): number => {
    if (outer >= dataCount) return 0;
    const at = dataAt(outer);
    const itemCount = hvar.getUint16(at);
    const wordField = hvar.getUint16(at + 2);
    const regionIndexCount = hvar.getUint16(at + 4);
    if (inner >= itemCount) return 0;
    const long = (wordField & 0x8000) !== 0;
    const words = wordField & 0x7fff;
    const rowSize = words * (long ? 4 : 2) + (regionIndexCount - words) * (long ? 2 : 1);
    let cell = at + 6 + regionIndexCount * 2 + inner * rowSize;
    let total = 0;
    for (let i = 0; i < regionIndexCount; i += 1) {
      const wide = i < words;
      const delta = long ? (wide ? hvar.getInt32(cell) : hvar.getInt16(cell)) : wide ? hvar.getInt16(cell) : hvar.getInt8(cell);
      cell += long ? (wide ? 4 : 2) : wide ? 2 : 1;
      total += delta * (scalars[hvar.getUint16(at + 6 + i * 2)] ?? 0);
    }
    return total;
  };
  if (mapping === 0) return glyph => deltaFor(0, glyph);
  const format = hvar.getUint8(mapping);
  const entryFormat = hvar.getUint8(mapping + 1);
  const mapCount = format === 0 ? hvar.getUint16(mapping + 2) : hvar.getUint32(mapping + 2);
  const dataStart = mapping + (format === 0 ? 4 : 6);
  const entrySize = ((entryFormat & 0x30) >> 4) + 1;
  const innerBits = (entryFormat & 0x0f) + 1;
  return glyph => {
    const index = Math.min(glyph, mapCount - 1);
    let entry = 0;
    for (let b = 0; b < entrySize; b += 1) entry = entry * 256 + hvar.getUint8(dataStart + index * entrySize + b);
    return deltaFor(Math.floor(entry / 2 ** innerBits), entry & ((1 << innerBits) - 1));
  };
}

/**
 * The width of English text in this font, per character, letter by letter from `hmtx`, at the instance asked for
 * when the font is variable.
 */
function textWidth(tables: Tables, hhea: DataView, instance: FontInstance = {}, caps = false): number | undefined {
  const { cmap, hmtx } = tables;
  if (cmap === undefined || hmtx === undefined || hhea.byteLength < 36) return undefined;
  const glyphOf = glyphFinder(cmap);
  if (glyphOf === undefined) return undefined;
  const metricsCount = hhea.getUint16(34);
  // A transformed hmtx (WOFF2) starts with one flags byte, then the same advance widths.
  const start = tables.hmtxTransformed === true ? 1 : 0;
  const stride = tables.hmtxTransformed === true ? 2 : 4;
  if (metricsCount === 0 || start + metricsCount * stride > hmtx.byteLength) return undefined;
  const varied = tables.fvar !== undefined && tables.HVAR !== undefined && (instance.wght !== undefined || instance.wdth !== undefined);
  const delta = varied ? advanceDeltas(tables.HVAR as DataView, normalisedCoordinates(tables.fvar as DataView, tables.avar, instance)) : (): number => 0;
  const advance = (glyph: number): number => hmtx.getUint16(start + Math.min(glyph, metricsCount - 1) * stride) + delta(glyph);
  let total = 0;
  let weights = 0;
  for (const [letter, weight] of Object.entries(LETTER_WEIGHTS)) {
    const glyph = glyphOf((caps ? letter.toUpperCase() : letter).charCodeAt(0));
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
export function readFontMetrics(bytes: Uint8Array, instance: FontInstance = {}): FontMetrics | undefined {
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
    const avgWidth = textWidth(tables, hhea, instance);
    const capsWidth = textWidth(tables, hhea, instance, true);
    if (avgWidth === undefined || capsWidth === undefined) return undefined;
    return { unitsPerEm, ascent: hhea.getInt16(4), descent: hhea.getInt16(6), lineGap: hhea.getInt16(8), avgWidth, capsWidth };
  } catch {
    return undefined;
  }
}

/**
 * Is this a font file whose structure holds together? Checks the signature (WOFF2, TrueType or OpenType), the header,
 * that it unpacks within the limits, and that the tables a browser needs to draw it (`head`, `hhea`, `cmap`, `hmtx`)
 * are there, inside the file, with a sane size to the em. It does not need the letters a to z, so a font of any
 * script is readable; `readFontMetrics` is the one that measures English text. It never throws.
 */
export function isReadableFont(bytes: Uint8Array): boolean {
  try {
    if (bytes.length < 12) return false;
    const signature = tag(bytes, 0);
    const tables = signature === 'wOF2' ? woff2Tables(bytes) : signature === '\u0000\u0001\u0000\u0000' || signature === 'OTTO' || signature === 'true' ? sfntTables(bytes) : undefined;
    if (tables === undefined) return false;
    const { head, hhea, cmap, hmtx } = tables;
    if (head === undefined || hhea === undefined || cmap === undefined || hmtx === undefined) return false;
    if (head.byteLength < 54 || hhea.byteLength < 36 || cmap.byteLength < 4) return false;
    const unitsPerEm = head.getUint16(18);
    if (unitsPerEm < 16 || unitsPerEm > 16384) return false;
    const start = tables.hmtxTransformed === true ? 1 : 0;
    const stride = tables.hmtxTransformed === true ? 2 : 4;
    const metricsCount = hhea.getUint16(34);
    return metricsCount > 0 && start + metricsCount * stride <= hmtx.byteLength;
  } catch {
    return false;
  }
}
