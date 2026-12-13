/** Every style value a capture read, added up across routes and widths, and grouped into likely scales. Pure: no browser here. */
import { contrastOfColours, parseColour } from '../../../definition/src/index.ts';
import type { Colour } from '../../../definition/src/index.ts';
import type { ButtonSeen, ControlSeen, StyleUse } from './page.ts';

export interface Value {
  readonly value: string;
  readonly count: number;
  /** Uses by the kind of thing that used it: page, text, link, button, field, card, nav, image, h1 to h6. */
  readonly in: Readonly<Record<string, number>>;
  /** For a property of words: characters drawn in it, by the kind of thing. */
  readonly chars?: Readonly<Record<string, number>>;
  readonly examples: readonly string[];
}

export interface ColourStep {
  readonly value: string;
  readonly count: number;
  /** Lightness from 0 (black) to 100 (white). */
  readonly lightness: number;
}

export interface LengthStep {
  readonly px: number;
  readonly count: number;
}

/** A hover or focus look: what changed from rest. Each change is `[at rest, then]`. */
export interface StateLook {
  readonly route: string;
  readonly width: number;
  readonly kind: 'link' | 'button' | 'card';
  readonly selector: string;
  readonly hover: Readonly<Record<string, readonly [string, string]>>;
  readonly focus?: Readonly<Record<string, readonly [string, string]>>;
}

export interface StylesFile {
  readonly formatVersion: 1;
  readonly url: string;
  readonly routes: readonly string[];
  readonly widths: readonly number[];
  readonly colours: {
    readonly text: readonly Value[];
    readonly background: readonly Value[];
    readonly border: readonly Value[];
    /** Every colour, as neutrals from dark to light and the rest by hue. */
    readonly scale: { readonly neutrals: readonly ColourStep[]; readonly hues: readonly { hue: string; steps: readonly ColourStep[] }[] };
  };
  readonly type: {
    readonly families: readonly Value[];
    readonly sizes: readonly Value[];
    readonly lineHeights: readonly Value[];
    readonly letterSpacing: readonly Value[];
    readonly weights: readonly Value[];
    readonly transforms: readonly Value[];
    readonly styles: readonly Value[];
    /** The sizes in use, smallest first, each as a ratio to the most used size of running text. */
    readonly scale: { readonly base: number | null; readonly steps: readonly (LengthStep & { ratio: number })[] };
  };
  readonly space: {
    readonly padding: readonly Value[];
    readonly gap: readonly Value[];
    readonly margin: readonly Value[];
    /** The unit most space is a whole number of, and the steps on and off it. */
    readonly scale: { readonly unit: number | null; readonly steps: readonly LengthStep[]; readonly offScale: readonly LengthStep[] };
  };
  readonly radius: { readonly values: readonly Value[]; readonly scale: readonly LengthStep[] };
  readonly shadows: readonly Value[];
  readonly borderWidths: { readonly all: readonly Value[]; readonly top: readonly Value[] };
  readonly maxWidths: readonly Value[];
  readonly controlHeights: readonly Value[];
  readonly states: readonly StateLook[];
  /** Every button and button-like link, once per route and width, for its kind. */
  readonly buttons: readonly Placed<ButtonSeen>[];
  /** Every button and field, once per route and width, with its height, for the tap size. */
  readonly controls: readonly Placed<ControlSeen>[];
}

/** A record read on one route at one width. */
export type Placed<T> = T & { readonly route: string; readonly width: number };

const CATEGORY: Record<string, string> = {
  text: 'text',
  background: 'background',
  border: 'border',
};

const gamma = (c: number): number => Math.round(Math.min(1, Math.max(0, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)) * 255);
const numberOf = (part: string, whole: number): number => (part.endsWith('%') ? (Number(part.slice(0, -1)) / 100) * whole : Number(part));

/**
 * Reads a colour as the browser reports it. Besides what the check reads, Chromium reports a colour mixed with
 * `color-mix()` or written in a wide gamut as `lab()`, `lch()` or `color(srgb ...)`, so those are read too.
 */
export function readColour(value: string): Colour | undefined {
  const plain = parseColour(value);
  if (plain !== undefined) return plain;
  const text = value.trim().toLowerCase();
  const fn = /^(lab|lch|color)\(\s*([^)]*)\)$/.exec(text);
  if (fn === null) return undefined;
  const [body, alphaText] = (fn[2] ?? '').split('/').map(x => x.trim());
  const parts = (body ?? '').split(/[\s,]+/).filter(x => x !== '');
  const alpha = alphaText === undefined ? 1 : numberOf(alphaText, 1);
  if (!Number.isFinite(alpha)) return undefined;
  if (fn[1] === 'color') {
    if (parts[0] !== 'srgb' || parts.length !== 4) return undefined;
    const rgb = parts.slice(1).map(x => Math.round(Math.min(1, Math.max(0, numberOf(x, 1))) * 255));
    return rgb.some(n => !Number.isFinite(n)) ? undefined : { rgb: rgb as [number, number, number], alpha };
  }
  if (parts.length !== 3) return undefined;
  const l = numberOf(parts[0] as string, 100);
  let a: number;
  let b: number;
  if (fn[1] === 'lab') {
    a = numberOf(parts[1] as string, 125);
    b = numberOf(parts[2] as string, 125);
  } else {
    const chroma = numberOf(parts[1] as string, 150);
    const hue = (Number.parseFloat(parts[2] as string) * Math.PI) / 180;
    a = chroma * Math.cos(hue);
    b = chroma * Math.sin(hue);
  }
  if (![l, a, b].every(Number.isFinite)) return undefined;
  // CIE Lab (D50, as CSS defines it) to XYZ, then to linear sRGB, then to sRGB.
  const e = 216 / 24389;
  const k = 24389 / 27;
  const fy = (l + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const x = (fx ** 3 > e ? fx ** 3 : (116 * fx - 16) / k) * 0.96422;
  const y = l > k * e ? fy ** 3 : l / k;
  const z = (fz ** 3 > e ? fz ** 3 : (116 * fz - 16) / k) * 0.82521;
  const r = 3.1338561 * x - 1.6168667 * y - 0.4906146 * z;
  const g = -0.9787684 * x + 1.9161415 * y + 0.033454 * z;
  const bl = 0.0719453 * x - 0.2289914 * y + 1.4052427 * z;
  return { rgb: [gamma(r), gamma(g), gamma(bl)], alpha };
}

/** A colour as lowercase hex, `#rrggbb` or `#rrggbbaa`. Anything that cannot be read stays as it was. */
export function hex(value: string): string {
  const colour = readColour(value);
  if (colour === undefined) return value.trim();
  const two = (n: number): string => Math.round(n).toString(16).padStart(2, '0');
  const alpha = colour.alpha >= 1 ? '' : two(colour.alpha * 255);
  return `#${two(colour.rgb[0])}${two(colour.rgb[1])}${two(colour.rgb[2])}${alpha}`;
}

/** Hue in degrees, saturation and lightness from 0 to 1, and how far the colour is from grey. */
export function hsl(value: string): { hue: number; saturation: number; lightness: number; chroma: number } | undefined {
  const colour = readColour(value);
  if (colour === undefined) return undefined;
  const [r, g, b] = colour.rgb.map(n => n / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const chroma = max - min;
  const saturation = chroma === 0 ? 0 : chroma / (1 - Math.abs(2 * lightness - 1));
  let hue = 0;
  if (chroma !== 0) {
    if (max === r) hue = ((g - b) / chroma) % 6;
    else if (max === g) hue = (b - r) / chroma + 2;
    else hue = (r - g) / chroma + 4;
    hue = (hue * 60 + 360) % 360;
  }
  return { hue, saturation, lightness, chroma };
}

/** A colour close to grey: no hue a person would name. */
export function isNeutral(value: string): boolean {
  const h = hsl(value);
  return h !== undefined && (h.chroma < 0.16 || h.saturation < 0.12);
}

const HUES: readonly [number, string][] = [
  [15, 'red'],
  [45, 'orange'],
  [70, 'yellow'],
  [160, 'green'],
  [200, 'teal'],
  [255, 'blue'],
  [290, 'purple'],
  [335, 'pink'],
  [360, 'red'],
];

export function hueName(value: string): string {
  const h = hsl(value);
  if (h === undefined) return 'unknown';
  return HUES.find(([upTo]) => h.hue < upTo)?.[1] ?? 'red';
}

export function contrast(a: string, b: string): number | undefined {
  const x = readColour(a);
  const y = readColour(b);
  return x === undefined || y === undefined ? undefined : contrastOfColours(x, y);
}

/** How far apart two colours are, as a straight line through red, green and blue, from 0 to about 441. */
export function distance(a: string, b: string): number | undefined {
  const x = readColour(a);
  const y = readColour(b);
  if (x === undefined || y === undefined) return undefined;
  return Math.hypot(x.rgb[0] - y.rgb[0], x.rgb[1] - y.rgb[1], x.rgb[2] - y.rgb[2]);
}

/** The first family of a font stack, without quotes. */
export function firstFamilyOf(stack: string): string {
  return (stack.split(',')[0] ?? '').trim().replace(/^["']|["']$/g, '');
}

/** A length in px, from px or rem (at 16px). Undefined for anything else. */
export function pxOf(value: string): number | undefined {
  const m = /^(-?[\d.]+(?:e[+-]?\d+)?)(px|rem)?$/i.exec(value.trim());
  if (m === null) return undefined;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return undefined;
  return m[2] === 'rem' ? n * 16 : m[2] === 'px' || n === 0 ? n : undefined;
}

const byCount = (a: Value, b: Value): number => b.count - a.count || a.value.localeCompare(b.value);

/** Adds the uses of several pages into one list per property. Colours become hex first, so one colour written two ways is one value. */
export function addUp(pages: readonly (readonly StyleUse[])[]): Map<string, Value[]> {
  const merged = new Map<string, Map<string, { value: string; count: number; in: Record<string, number>; chars?: Record<string, number>; examples: string[] }>>();
  for (const uses of pages) {
    for (const use of uses) {
      const value = CATEGORY[use.property] !== undefined ? hex(use.value) : use.value;
      const values = merged.get(use.property) ?? new Map();
      merged.set(use.property, values);
      const at = values.get(value) ?? { value, count: 0, in: {}, examples: [] };
      values.set(value, at);
      at.count += use.count;
      for (const [k, n] of Object.entries(use.in)) at.in[k] = (at.in[k] ?? 0) + n;
      if (use.chars !== undefined) {
        at.chars = at.chars ?? {};
        for (const [k, n] of Object.entries(use.chars)) at.chars[k] = (at.chars[k] ?? 0) + n;
      }
      for (const e of use.examples) if (at.examples.length < 3 && !at.examples.includes(e)) at.examples.push(e);
    }
  }
  return new Map([...merged].map(([property, values]) => [property, [...values.values()].sort(byCount)]));
}

/** Uses of a value by some kinds of thing. */
export function usedIn(value: Value, kinds: readonly string[]): number {
  return kinds.reduce((n, k) => n + (value.in[k] ?? 0), 0);
}

/** Characters drawn in a value by some kinds of thing: how much is read in it, not how many boxes use it. */
export function readIn(value: Value, kinds: readonly string[]): number {
  return kinds.reduce((n, k) => n + (value.chars?.[k] ?? 0), 0);
}

function lengthSteps(values: readonly Value[]): LengthStep[] {
  const counts = new Map<number, number>();
  for (const v of values) {
    const px = pxOf(v.value);
    if (px === undefined || px <= 0) continue;
    const key = Math.round(px * 100) / 100;
    counts.set(key, (counts.get(key) ?? 0) + v.count);
  }
  return [...counts].map(([px, count]) => ({ px, count })).sort((a, b) => a.px - b.px);
}

/** The unit most of the space is a whole number of: 8, 4 or 2, when at least four in five uses fit it. */
export function spaceUnit(steps: readonly LengthStep[]): number | null {
  const total = steps.reduce((n, s) => n + s.count, 0);
  if (total === 0) return null;
  for (const unit of [8, 4, 2]) {
    const fits = steps.filter(s => s.px % unit === 0).reduce((n, s) => n + s.count, 0);
    if (fits / total >= 0.8) return unit;
  }
  return null;
}

/** The text sizes: the most used size of running text is the base, and every size is a ratio to it. */
export function typeScale(sizes: readonly Value[]): StylesFile['type']['scale'] {
  const running = [...sizes].sort((a, b) => readIn(b, ['text', 'nav', 'link']) - readIn(a, ['text', 'nav', 'link']) || usedIn(b, ['text', 'nav', 'link']) - usedIn(a, ['text', 'nav', 'link']) || b.count - a.count)[0];
  const base = running === undefined ? null : (pxOf(running.value) ?? null);
  return { base, steps: lengthSteps(sizes).map(s => ({ ...s, ratio: base === null ? 1 : Math.round((s.px / base) * 1000) / 1000 })) };
}

/** Groups every colour seen: neutrals from dark to light, then each hue from dark to light. */
export function colourScale(values: readonly Value[]): StylesFile['colours']['scale'] {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v.value, (counts.get(v.value) ?? 0) + v.count);
  const step = (value: string, count: number): ColourStep => ({ value, count, lightness: Math.round((hsl(value)?.lightness ?? 0) * 100) });
  const all = [...counts].map(([value, count]) => step(value, count)).filter(s => readColour(s.value) !== undefined);
  const neutrals = all.filter(s => isNeutral(s.value)).sort((a, b) => a.lightness - b.lightness);
  const hues = new Map<string, ColourStep[]>();
  for (const s of all.filter(s => !isNeutral(s.value))) hues.set(hueName(s.value), [...(hues.get(hueName(s.value)) ?? []), s]);
  return {
    neutrals,
    hues: [...hues].map(([hue, steps]) => ({ hue, steps: steps.sort((a, b) => a.lightness - b.lightness) })).sort((a, b) => b.steps.reduce((n, s) => n + s.count, 0) - a.steps.reduce((n, s) => n + s.count, 0)),
  };
}

/** Builds styles.json from the uses read on every page and the hover and focus looks. */
export function buildStyles(input: {
  url: string;
  routes: readonly string[];
  widths: readonly number[];
  pages: readonly (readonly StyleUse[])[];
  states: readonly StateLook[];
  buttons?: readonly Placed<ButtonSeen>[];
  controls?: readonly Placed<ControlSeen>[];
}): StylesFile {
  const all = addUp(input.pages);
  const get = (p: string): Value[] => all.get(p) ?? [];
  const space = [...get('padding'), ...get('gap'), ...get('margin')];
  const spaceSteps = lengthSteps(space);
  const unit = spaceUnit(spaceSteps);
  return {
    formatVersion: 1,
    url: input.url,
    routes: input.routes,
    widths: input.widths,
    colours: {
      text: get('text'),
      background: get('background'),
      border: get('border'),
      scale: colourScale([...get('text'), ...get('background'), ...get('border')]),
    },
    type: {
      families: get('font-family'),
      sizes: get('font-size'),
      lineHeights: get('line-height'),
      letterSpacing: get('letter-spacing'),
      weights: get('font-weight'),
      transforms: get('text-transform'),
      styles: get('font-style'),
      scale: typeScale(get('font-size')),
    },
    space: {
      padding: get('padding'),
      gap: get('gap'),
      margin: get('margin'),
      scale: {
        unit,
        steps: unit === null ? spaceSteps : spaceSteps.filter(s => s.px % unit === 0),
        offScale: unit === null ? [] : spaceSteps.filter(s => s.px % unit !== 0),
      },
    },
    radius: { values: get('radius'), scale: lengthSteps(get('radius')) },
    shadows: get('shadow'),
    borderWidths: { all: get('border-width'), top: get('border-top-width') },
    maxWidths: get('max-width'),
    controlHeights: get('control-height'),
    states: input.states,
    buttons: input.buttons ?? [],
    controls: input.controls ?? [],
  };
}
