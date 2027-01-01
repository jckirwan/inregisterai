import { luminance } from './color.ts';
import type { Rgb } from './color.ts';

/** A colour as the screen would draw it: red, green and blue from 0 to 255, and how solid it is from 0 to 1. */
export interface Colour {
  readonly rgb: Rgb;
  readonly alpha: number;
}

const NAMED =
  'aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969 dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000 greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080 lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3 lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de lightyellow ffffe0 lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000 mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen 3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6 palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093 papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6 purple 800080 rebeccapurple 663399 red ff0000 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090 slategrey 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32'.split(' ');

const NAMED_COLOURS: ReadonlyMap<string, string> = new Map(
  Array.from({ length: NAMED.length / 2 }, (_unused, i) => [NAMED[i * 2] as string, NAMED[i * 2 + 1] as string] as const),
);

const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));

const NUMBER = '[+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?';

/** A number, or a percentage of `full`. The word `none` counts as 0. */
function amount(text: string | undefined, full: number): number | undefined {
  if (text === undefined) return undefined;
  if (text === 'none') return 0;
  const match = new RegExp(`^(${NUMBER})(%?)$`, 'i').exec(text);
  if (match === null) return undefined;
  const n = Number(match[1]);
  return match[2] === '%' ? (n / 100) * full : n;
}

/** An angle in degrees. A bare number is degrees. */
function angle(text: string | undefined): number | undefined {
  if (text === undefined) return undefined;
  if (text === 'none') return 0;
  const match = new RegExp(`^(${NUMBER})(deg|grad|rad|turn)?$`, 'i').exec(text);
  if (match === null) return undefined;
  const n = Number(match[1]);
  const unit = (match[2] ?? 'deg').toLowerCase();
  const degrees = unit === 'grad' ? n * 0.9 : unit === 'rad' ? (n * 180) / Math.PI : unit === 'turn' ? n * 360 : n;
  return ((degrees % 360) + 360) % 360;
}

function toByte(linear: number): number {
  const c = clamp(linear, 0, 1);
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  return clamp(Math.round(s * 255), 0, 255);
}

function fromOklab(l: number, a: number, b: number): Rgb {
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toByte(4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_),
    toByte(-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_),
    toByte(-0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_),
  ];
}

function fromHsl(h: number, s: number, l: number): Rgb {
  const k = (n: number): number => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number): number => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return [f(0), f(8), f(4)];
}

/**
 * Reads any one colour a brand might write: hex (3, 4, 6 or 8 digits), rgb()/rgba(), hsl()/hsla(),
 * oklab(), oklch(), a colour name, or `transparent`. A colour a screen cannot draw is clamped to the
 * nearest one it can. Anything else (a gradient, `currentcolor`, a leftover var()) is undefined.
 */
export function parseColour(value: string): Colour | undefined {
  const text = value.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text);
  if (hex !== null) {
    const raw = hex[1] as string;
    const digits = raw.length <= 4 ? [...raw].map(c => c + c).join('') : raw;
    const byte = (i: number): number => parseInt(digits.slice(i * 2, i * 2 + 2), 16);
    return { rgb: [byte(0), byte(1), byte(2)], alpha: digits.length === 8 ? byte(3) / 255 : 1 };
  }
  if (text === 'transparent') return { rgb: [0, 0, 0], alpha: 0 };
  const named = NAMED_COLOURS.get(text);
  if (named !== undefined) return parseColour(`#${named}`);
  if (text.startsWith('color-mix(')) return mixColours(text);

  const fn = /^(rgba?|hsla?|oklab|oklch)\(\s*([^()]*?)\s*\)$/.exec(text);
  if (fn === null) return undefined;
  const name = fn[1] as string;
  const [colourPart, alphaPart, ...extra] = (fn[2] as string).split('/').map(part => part.trim());
  if (extra.length > 0 || colourPart === undefined) return undefined;
  let parts = colourPart.split(/[\s,]+/).filter(part => part !== '');
  let alphaText = alphaPart;
  if (alphaText === undefined && parts.length === 4) {
    // The older comma form puts the alpha last: rgba(1, 2, 3, 0.5).
    alphaText = parts[3];
    parts = parts.slice(0, 3);
  }
  if (parts.length !== 3) return undefined;
  const alpha = alphaText === undefined ? 1 : amount(alphaText, 1);
  if (alpha === undefined) return undefined;
  const a = clamp(alpha, 0, 1);

  if (name === 'rgb' || name === 'rgba') {
    const channels = parts.map(p => amount(p, 255));
    if (channels.some(c => c === undefined)) return undefined;
    return { rgb: channels.map(c => clamp(Math.round(c as number), 0, 255)) as unknown as Rgb, alpha: a };
  }
  if (name === 'hsl' || name === 'hsla') {
    const h = angle(parts[0]);
    const s = amount(parts[1], 1);
    const l = amount(parts[2], 1);
    if (h === undefined || s === undefined || l === undefined) return undefined;
    return { rgb: fromHsl(h, clamp(s, 0, 1), clamp(l, 0, 1)), alpha: a };
  }
  const l = amount(parts[0], 1);
  if (l === undefined) return undefined;
  if (name === 'oklab') {
    const x = amount(parts[1], 0.4);
    const y = amount(parts[2], 0.4);
    if (x === undefined || y === undefined) return undefined;
    return { rgb: fromOklab(clamp(l, 0, 1), x, y), alpha: a };
  }
  const chroma = amount(parts[1], 0.4);
  const hue = angle(parts[2]);
  if (chroma === undefined || hue === undefined) return undefined;
  const radians = (hue * Math.PI) / 180;
  const c = Math.max(0, chroma);
  return { rgb: fromOklab(clamp(l, 0, 1), c * Math.cos(radians), c * Math.sin(radians)), alpha: a };
}

/** The arguments of a function call, split at the commas that are not inside brackets. */
function splitTopLevel(inside: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let at = 0; at < inside.length; at += 1) {
    const char = inside[at];
    if (char === '(') depth += 1;
    else if (char === ')') depth -= 1;
    else if (char === ',' && depth === 0) {
      parts.push(inside.slice(start, at).trim());
      start = at + 1;
    }
  }
  parts.push(inside.slice(start).trim());
  return parts;
}

/** A colour with an optional percentage after it, as `color-mix()` takes it: `#0ff 14%`. */
function mixPart(text: string): { colour: Colour; share: number | undefined } | undefined {
  const match = new RegExp(`^(.*?)(?:\\s+(${NUMBER})%)?$`, 'i').exec(text);
  const colour = match === null ? undefined : parseColour(match[1] ?? '');
  if (match === null || colour === undefined) return undefined;
  return { colour, share: match[2] === undefined ? undefined : Number(match[2]) / 100 };
}

/**
 * `color-mix(in srgb, A p%, B q%)`, the way CSS Color 5 mixes: the shares are made to add up to one, the colours are mixed
 * with their alpha taken into each channel, and a pair of shares under one in all makes the result that much see-through. So
 * `color-mix(in srgb, #0ff 14%, transparent)` is `#0ff` at 14%. Only the `srgb` space is read; any other is undefined.
 */
function mixColours(text: string): Colour | undefined {
  const inner = /^color-mix\((.*)\)$/.exec(text)?.[1];
  if (inner === undefined) return undefined;
  const [space, first, second, ...extra] = splitTopLevel(inner);
  if (space !== 'in srgb' || first === undefined || second === undefined || extra.length > 0) return undefined;
  const a = mixPart(first);
  const b = mixPart(second);
  if (a === undefined || b === undefined) return undefined;
  let p = a.share ?? (b.share === undefined ? 0.5 : 1 - b.share);
  let q = b.share ?? 1 - p;
  if (p < 0 || q < 0 || p + q === 0) return undefined;
  const total = p + q;
  const fade = Math.min(total, 1);
  p /= total;
  q /= total;
  const alpha = a.colour.alpha * p + b.colour.alpha * q;
  if (alpha === 0) return { rgb: [0, 0, 0], alpha: 0 };
  const channel = (i: 0 | 1 | 2): number => clamp(Math.round((a.colour.rgb[i] * a.colour.alpha * p + b.colour.rgb[i] * b.colour.alpha * q) / alpha), 0, 255);
  return { rgb: [channel(0), channel(1), channel(2)], alpha: alpha * fade };
}

/** Lays a colour that is not fully solid over another, the way the screen does. */
export function composite(top: Colour, under: Colour): Colour {
  const alpha = top.alpha + under.alpha * (1 - top.alpha);
  if (alpha === 0) return { rgb: [0, 0, 0], alpha: 0 };
  const mix = (i: 0 | 1 | 2): number => Math.round((top.rgb[i] * top.alpha + under.rgb[i] * under.alpha * (1 - top.alpha)) / alpha);
  return { rgb: [mix(0), mix(1), mix(2)], alpha };
}

/** Contrast ratio between two solid colours, from 1 to 21. */
export function contrastOfColours(a: Colour, b: Colour): number {
  const lums = [luminance(a.rgb), luminance(b.rgb)].sort((x, y) => y - x);
  return ((lums[0] as number) + 0.05) / ((lums[1] as number) + 0.05);
}

/** The measured contrast, or the reason it could not be measured. */
export type Measured =
  | { readonly kind: 'ratio'; readonly ratio: number }
  | { readonly kind: 'not-a-colour'; readonly values: readonly string[] }
  | { readonly kind: 'see-through'; readonly values: readonly string[] };

/**
 * Measures text on a surface, each in any colour format. A see-through surface is laid over `page` first,
 * then see-through text over that. With no solid `page` to lay it on, a see-through surface cannot be measured.
 */
export function measureContrast(text: string, surface: string, page?: string): Measured {
  const textColour = parseColour(text);
  const surfaceColour = parseColour(surface);
  if (textColour === undefined || surfaceColour === undefined) {
    return { kind: 'not-a-colour', values: [text, surface].filter((_value, i) => [textColour, surfaceColour][i] === undefined) };
  }
  const pageColour = page === undefined ? undefined : parseColour(page);
  let under = surfaceColour;
  if (under.alpha < 1) {
    if (pageColour === undefined || pageColour.alpha < 1) return { kind: 'see-through', values: [surface] };
    under = composite(under, pageColour);
  }
  const top = textColour.alpha < 1 ? composite(textColour, under) : textColour;
  return { kind: 'ratio', ratio: contrastOfColours(top, under) };
}

/**
 * Whether a button of one emphasis lets a dark area show through, in one brand: its own fill is unset or see-through. Such a
 * button is drawn on the area, so a tone on it is the area's colour for that tone and not the page's. `emphasis` is the
 * emphasis step's setting, such as `--button-bare`. A quiet button takes the inverse panel's quiet fill there, so that one
 * must let the area through too.
 */
export function letsAreaThrough(emphasis: string, read: (name: string) => string | undefined): boolean {
  const through = (name: string): boolean => {
    const value = read(name);
    return value === undefined || measureContrast(value, value).kind === 'see-through';
  };
  const inverse = emphasis === '--button-quiet' ? '--inverse-quiet-surface' : undefined;
  return through(`${emphasis}-surface`) && (inverse === undefined || through(inverse));
}
