/** A colour as red, green, blue (0 to 255) and alpha (0 to 1). */
export interface Rgba {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
}

/** One colour found in a source file. */
export interface ColourHit {
  /** The text as typed, for example `#1a73e8` or `rgb(26, 115, 232)`. */
  readonly raw: string;
  readonly offset: number;
  readonly rgba: Rgba;
}

/** One distinct colour and how often it was typed. */
export interface ColourMember {
  /** The colour in one fixed spelling: `#rrggbb`, or `rgba(r, g, b, a)` when it is see-through. */
  readonly value: string;
  readonly count: number;
  /** Every spelling that was typed for it. */
  readonly spellings: readonly string[];
}

/** Colours that sit close enough together to be one colour typed several ways. */
export interface ColourGroup {
  readonly members: readonly ColourMember[];
}

/**
 * How far apart two colours may be and still count as near-identical.
 * The distance is Delta E (1976): the straight-line distance in CIE Lab space.
 * Around 2 is the smallest difference a person can see; under 6 reads as "the same colour, typed twice".
 */
export const NEAR_IDENTICAL_DISTANCE = 6;

const NAMED: Readonly<Record<string, string>> = {
  white: '#ffffff', black: '#000000', red: '#ff0000', blue: '#0000ff', green: '#008000', gray: '#808080', grey: '#808080',
  orange: '#ffa500', yellow: '#ffff00', purple: '#800080', pink: '#ffc0cb', navy: '#000080', teal: '#008080',
  silver: '#c0c0c0', maroon: '#800000', olive: '#808000', lime: '#00ff00', aqua: '#00ffff', cyan: '#00ffff',
  fuchsia: '#ff00ff', magenta: '#ff00ff', royalblue: '#4169e1', dodgerblue: '#1e90ff', steelblue: '#4682b4',
  cornflowerblue: '#6495ed', skyblue: '#87ceeb', lightblue: '#add8e6', darkblue: '#00008b', midnightblue: '#191970',
  slateblue: '#6a5acd', tomato: '#ff6347', crimson: '#dc143c', firebrick: '#b22222', darkred: '#8b0000',
  coral: '#ff7f50', salmon: '#fa8072', gold: '#ffd700', khaki: '#f0e68c', beige: '#f5f5dc', ivory: '#fffff0',
  tan: '#d2b48c', brown: '#a52a2a', indigo: '#4b0082', violet: '#ee82ee', orchid: '#da70d6', whitesmoke: '#f5f5f5',
  gainsboro: '#dcdcdc', lightgray: '#d3d3d3', lightgrey: '#d3d3d3', darkgray: '#a9a9a9', darkgrey: '#a9a9a9',
  dimgray: '#696969', dimgrey: '#696969', slategray: '#708090', slategrey: '#708090', seagreen: '#2e8b57',
  forestgreen: '#228b22', limegreen: '#32cd32', darkgreen: '#006400', turquoise: '#40e0d0', aliceblue: '#f0f8ff',
  ghostwhite: '#f8f8ff', snow: '#fffafa', lavender: '#e6e6fa', hotpink: '#ff69b4', darkorange: '#ff8c00',
};

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function parseHex(text: string): Rgba | null {
  const hex = text.slice(1);
  if (!/^[0-9a-f]+$/i.test(hex)) return null;
  const pair = (at: number): number => parseInt(hex.slice(at, at + 2), 16);
  const single = (at: number): number => parseInt(hex.charAt(at) + hex.charAt(at), 16);
  if (hex.length === 3) return { r: single(0), g: single(1), b: single(2), a: 1 };
  if (hex.length === 4) return { r: single(0), g: single(1), b: single(2), a: single(3) / 255 };
  if (hex.length === 6) return { r: pair(0), g: pair(2), b: pair(4), a: 1 };
  if (hex.length === 8) return { r: pair(0), g: pair(2), b: pair(4), a: pair(6) / 255 };
  return null;
}

/** Reads the numbers inside `name( ... )`. A percentage is scaled so that 100% equals `percentOf`. */
function parts(inner: string): { readonly main: readonly string[]; readonly alpha: string | undefined } {
  const [before, after] = inner.split('/');
  const main = (before ?? '').split(/[\s,]+/).filter(part => part !== '');
  if (after !== undefined) return { main, alpha: after.trim() };
  return main.length >= 4 ? { main: main.slice(0, 3), alpha: main[3] } : { main, alpha: undefined };
}

function number(text: string | undefined, percentOf: number): number {
  if (text === undefined) return Number.NaN;
  const value = parseFloat(text);
  return text.trim().endsWith('%') ? (value / 100) * percentOf : value;
}

function alphaOf(text: string | undefined): number {
  if (text === undefined) return 1;
  const value = number(text, 1);
  return Number.isNaN(value) ? 1 : clamp(value, 0, 1);
}

function hslToRgb(h: number, s: number, l: number): readonly [number, number, number] {
  const hue = (((h % 360) + 360) % 360) / 360;
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t0: number): number => {
    const t = t0 < 0 ? t0 + 1 : t0 > 1 ? t0 - 1 : t0;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [channel(hue + 1 / 3) * 255, channel(hue) * 255, channel(hue - 1 / 3) * 255];
}

function oklchToRgb(l: number, c: number, hDegrees: number): readonly [number, number, number] {
  const h = (hDegrees * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l3 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m3 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s3 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ] as const;
  const gamma = (v: number): number => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(v, 0) ** (1 / 2.4) - 0.055) * 255;
  return [gamma(linear[0]), gamma(linear[1]), gamma(linear[2])];
}

function rounded(r: number, g: number, b: number, a: number): Rgba | null {
  if ([r, g, b].some(value => Number.isNaN(value))) return null;
  return { r: Math.round(clamp(r, 0, 255)), g: Math.round(clamp(g, 0, 255)), b: Math.round(clamp(b, 0, 255)), a };
}

/** Reads one colour as typed. Gives `null` when the text is not a colour this scanner understands. */
export function parseColour(text: string): Rgba | null {
  const value = text.trim().toLowerCase();
  if (value.startsWith('#')) return parseHex(value);
  const named = NAMED[value];
  if (named !== undefined) return parseHex(named);
  const call = /^(rgba?|hsla?|oklch)\(([^()]*)\)$/.exec(value);
  if (call === null) return null;
  const { main, alpha } = parts(call[2] ?? '');
  const a = alphaOf(alpha);
  const kind = call[1] ?? '';
  if (kind.startsWith('rgb')) return rounded(number(main[0], 255), number(main[1], 255), number(main[2], 255), a);
  if (kind.startsWith('hsl')) {
    const [r, g, b] = hslToRgb(number(main[0], 360), number(main[1], 1), number(main[2], 1));
    return rounded(r, g, b, a);
  }
  const [r, g, b] = oklchToRgb(number(main[0], 1), number(main[1], 0.4), number(main[2], 360));
  return rounded(r, g, b, a);
}

/** One fixed spelling for a colour, so the same colour typed two ways counts once. */
export function colourKey(colour: Rgba): string {
  if (colour.a < 1) return `rgba(${colour.r}, ${colour.g}, ${colour.b}, ${Math.round(colour.a * 100) / 100})`;
  const hex = (value: number): string => value.toString(16).padStart(2, '0');
  return `#${hex(colour.r)}${hex(colour.g)}${hex(colour.b)}`;
}

function toLab(colour: Rgba): readonly [number, number, number] {
  const linear = (value: number): number => {
    const v = value / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const r = linear(colour.r);
  const g = linear(colour.g);
  const b = linear(colour.b);
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** Delta E (1976) between two colours. See-through colours only compare with colours about as see-through. */
export function colourDistance(one: Rgba, other: Rgba): number {
  if (Math.abs(one.a - other.a) > 0.15) return Number.POSITIVE_INFINITY;
  const a = toLab(one);
  const b = toLab(other);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

const HEX = /(?<![\w&/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
const CALL = /\b(?:rgba?|hsla?|oklch)\(\s*[^()]*\)/gi;
const STYLE_PROPERTY =
  /(?<![\w-])(color|background(?:-color|Color)?|border[\w-]*|outline[\w-]*|fill|stroke|box-shadow|boxShadow|caret-color|accent-color)\s*:\s*['"]?([^;'"\n{}]+)/g;

/** Finds colour values in CSS declarations only, so an id selector like `#add` is not read as a colour. */
function cssValueRanges(source: string): readonly (readonly [number, number])[] {
  const ranges: (readonly [number, number])[] = [];
  const declaration = /:\s*([^;{}]+)(?=[;}])/g;
  for (let match = declaration.exec(source); match !== null; match = declaration.exec(source)) {
    const value = match[1] ?? '';
    const start = match.index + match[0].length - value.length;
    ranges.push([start, start + value.length]);
  }
  return ranges;
}

/**
 * Finds every colour typed into a source text.
 * Comments must already be blanked out. `css` says the whole text is a stylesheet.
 */
/**
 * The fallback part of every `var(--x, <fallback>)`: from the comma to the closing bracket.
 * A colour there is only used when the token is missing, so it is not typed in.
 */
function varFallbackRanges(source: string): (readonly [number, number])[] {
  const ranges: (readonly [number, number])[] = [];
  const start = /var\(\s*--[\w-]+\s*,/g;
  for (let match = start.exec(source); match !== null; match = start.exec(source)) {
    let depth = 1;
    let end = match.index + match[0].length;
    for (; end < source.length && depth > 0; end++) {
      const char = source.charAt(end);
      if (char === '(') depth += 1;
      else if (char === ')') depth -= 1;
      else if (char === '\n' && depth > 0 && end - match.index > 400) break;
    }
    ranges.push([match.index + match[0].length, end]);
  }
  return ranges;
}

/**
 * The value of every custom property that is being defined, as in `--ink: #121114;`.
 * A colour there is a token being made, not a colour typed in where it is used.
 */
function tokenDefinitionRanges(source: string): (readonly [number, number])[] {
  const ranges: (readonly [number, number])[] = [];
  const definition = /(?<![\w-])--[\w-]+\s*:\s*([^;{}\n]+)/g;
  for (let match = definition.exec(source); match !== null; match = definition.exec(source)) {
    const value = match[1] ?? '';
    const start = match.index + match[0].length - value.length;
    ranges.push([start, start + value.length]);
  }
  return ranges;
}

export function findColours(source: string, css: boolean): ColourHit[] {
  const hits = new Map<number, ColourHit>();
  const add = (raw: string, offset: number): void => {
    const rgba = parseColour(raw);
    if (rgba !== null && !hits.has(offset)) hits.set(offset, { raw, offset, rgba });
  };
  const inside = css ? cssValueRanges(source) : null;
  const fallbacks = [...varFallbackRanges(source), ...tokenDefinitionRanges(source)];
  const allowed = (offset: number): boolean =>
    (inside === null || inside.some(([from, to]) => offset >= from && offset < to)) && !fallbacks.some(([from, to]) => offset >= from && offset < to);

  for (const pattern of [HEX, CALL]) {
    pattern.lastIndex = 0;
    for (let match = pattern.exec(source); match !== null; match = pattern.exec(source)) {
      if (!allowed(match.index)) continue;
      // A link to a place on the page, such as href="#faq", is not a colour.
      if (/(?:href|to|xlink:href)\s*=\s*\{?["'`]$/.test(source.slice(Math.max(0, match.index - 16), match.index))) continue;
      add(match[0], match.index);
    }
  }

  STYLE_PROPERTY.lastIndex = 0;
  for (let match = STYLE_PROPERTY.exec(source); match !== null; match = STYLE_PROPERTY.exec(source)) {
    const value = match[2] ?? '';
    const valueStart = match.index + match[0].length - value.length;
    const word = /(?<![\w#.$-])[a-z]+(?![\w(.-])/gi;
    for (let name = word.exec(value); name !== null; name = word.exec(value)) {
      if (NAMED[name[0].toLowerCase()] !== undefined && allowed(valueStart + name.index)) add(name[0], valueStart + name.index);
    }
  }
  return [...hits.values()].sort((a, b) => a.offset - b.offset);
}

/**
 * Groups colours that are near-identical.
 * The most-used colour starts a group. Each other colour joins the first group whose starting colour
 * is within NEAR_IDENTICAL_DISTANCE of it, or starts a group of its own.
 */
export function groupColours(hits: readonly ColourHit[]): ColourGroup[] {
  const byKey = new Map<string, { rgba: Rgba; count: number; spellings: Set<string> }>();
  for (const hit of hits) {
    const key = colourKey(hit.rgba);
    const entry = byKey.get(key) ?? { rgba: hit.rgba, count: 0, spellings: new Set<string>() };
    entry.count += 1;
    entry.spellings.add(hit.raw);
    byKey.set(key, entry);
  }
  const ordered = [...byKey.entries()].sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]));
  const groups: { anchor: Rgba; members: ColourMember[] }[] = [];
  for (const [value, entry] of ordered) {
    const member: ColourMember = { value, count: entry.count, spellings: [...entry.spellings] };
    const home = groups.find(group => colourDistance(group.anchor, entry.rgba) <= NEAR_IDENTICAL_DISTANCE);
    if (home === undefined) groups.push({ anchor: entry.rgba, members: [member] });
    else home.members.push(member);
  }
  return groups.map(group => ({ members: group.members }));
}
