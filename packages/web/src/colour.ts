/**
 * The maths of a colour that a person picks (0195). A colour is held as hue (0 to 360), saturation and brightness (0 to 1) and
 * how solid it is (0 to 1), so a grey keeps its hue. Only numbers read here are ever written back into a page: a value that is
 * not a colour is nothing, so a value can put no other words into a style. Nothing here touches the page.
 */
export interface Hsv {
  readonly h: number;
  readonly s: number;
  readonly v: number;
  readonly a: number;
}

export const FORMATS = ['hex', 'hexa', 'rgb', 'rgba', 'hsl', 'hsla', 'hsb', 'hsba'] as const;
export type Format = (typeof FORMATS)[number];

const within = (value: number, most: number): number => Math.min(most, Math.max(0, value));

/** Red, green and blue, each 0 to 255. */
export function channels({ h, s, v }: Hsv): [number, number, number] {
  const part = (n: number): number => {
    const k = (n + h / 60) % 6;
    return Math.round((v - v * s * within(Math.min(k, 4 - k), 1)) * 255);
  };
  return [part(5), part(3), part(1)];
}

/** From red, green and blue. A grey has no hue of its own, so it keeps the one given. */
export function fromChannels(red: number, green: number, blue: number, a = 1, hue = 0): Hsv {
  const [r, g, b] = [within(red, 255) / 255, within(green, 255) / 255, within(blue, 255) / 255];
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  const turn = d === 0 ? undefined : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: turn === undefined ? hue : turn * 60, s: v === 0 ? 0 : d / v, v, a: within(a, 1) };
}

/** Saturation and lightness as the hsl way of writing has them, each 0 to 1. */
export function toLightness({ s, v }: Hsv): { saturation: number; lightness: number } {
  const lightness = v * (1 - s / 2);
  const room = Math.min(lightness, 1 - lightness);
  return { saturation: room === 0 ? 0 : (v - lightness) / room, lightness };
}

export function fromLightness(h: number, saturation: number, lightness: number, a: number): Hsv {
  const v = lightness + saturation * Math.min(lightness, 1 - lightness);
  return { h, s: v === 0 ? 0 : 2 * (1 - lightness / v), v, a };
}

/** Reads `#rgb`, `#rrggbb`, with or without the opacity, or `rgb()`, `hsl()` and `hsb()`. Anything else is nothing. */
export function readColour(text: string): Hsv | undefined {
  const words = text.trim().toLowerCase();
  const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(words)?.[1];
  if (hex !== undefined) {
    const full = hex.length < 6 ? [...hex].map(one => one + one).join('') : hex;
    const at = (from: number): number => parseInt(full.slice(from, from + 2), 16);
    return fromChannels(at(0), at(2), at(4), full.length === 8 ? at(6) / 255 : 1);
  }
  const found = /^(rgb|hsl|hsb|hsv)a?\(([^()]*)\)$/.exec(words);
  if (found === null) return undefined;
  const parts = (found[2] ?? '').split(/[\s,/]+/).filter(Boolean);
  if ((parts.length !== 3 && parts.length !== 4) || parts.some(part => !/^-?(\d+|\d*\.\d+)(%|deg)?$/.test(part))) return undefined;
  const [x = 0, y = 0, z = 0] = parts.map(part => parseFloat(part));
  const alpha = parts[3];
  const a = alpha === undefined ? 1 : within(parseFloat(alpha) / (alpha.endsWith('%') ? 100 : 1), 1);
  if (found[1] === 'rgb') return fromChannels(x, y, z, a);
  const h = ((x % 360) + 360) % 360;
  if (found[1] === 'hsl') return fromLightness(h, within(y, 100) / 100, within(z, 100) / 100, a);
  return { h, s: within(y, 100) / 100, v: within(z, 100) / 100, a };
}

const two = (value: number): string => Math.round(value).toString(16).padStart(2, '0');

/** Writes a colour in one of the closed list of ways. */
export function writeColour(colour: Hsv, format: Format): string {
  const [r, g, b] = channels(colour);
  const solid = format.endsWith('a');
  const a = Math.round(colour.a * 100) / 100;
  if (format.startsWith('hex')) return `#${two(r)}${two(g)}${two(b)}${solid ? two(colour.a * 255) : ''}`;
  const tail = solid ? `, ${a}` : '';
  if (format.startsWith('rgb')) return `${format}(${r}, ${g}, ${b}${tail})`;
  const { saturation, lightness } = toLightness(colour);
  const [second, third] = format.startsWith('hsl') ? [saturation, lightness] : [colour.s, colour.v];
  return `${format}(${Math.round(colour.h)}, ${Math.round(second * 100)}%, ${Math.round(third * 100)}%${tail})`;
}

/** Whether black reads better than white on this colour, for a mark drawn over it. */
export function darkMark(colour: Hsv): boolean {
  const [r, g, b] = channels(colour).map(one => {
    const share = one / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179;
}

export const CHANNELS = ['hue', 'saturation', 'brightness', 'lightness', 'red', 'green', 'blue', 'alpha'] as const;

export type Channel = (typeof CHANNELS)[number];

/** The most a channel's slider goes to. */
export const MOST: Readonly<Record<Channel, number>> = { hue: 360, saturation: 100, brightness: 100, lightness: 100, red: 255, green: 255, blue: 255, alpha: 100 };

/** The part of a colour one channel's slider shows. */
export function held(colour: Hsv, channel: Channel): number {
  if (channel === 'hue') return colour.h;
  if (channel === 'saturation') return colour.s * 100;
  if (channel === 'brightness') return colour.v * 100;
  if (channel === 'lightness') return toLightness(colour).lightness * 100;
  if (channel === 'alpha') return colour.a * 100;
  return channels(colour)[channel === 'red' ? 0 : channel === 'green' ? 1 : 2];
}

/** The colour with one channel moved. */
export function moved(colour: Hsv, channel: Channel, value: number): Hsv {
  if (channel === 'hue') return { ...colour, h: value };
  if (channel === 'saturation') return { ...colour, s: value / 100 };
  if (channel === 'brightness') return { ...colour, v: value / 100 };
  if (channel === 'alpha') return { ...colour, a: value / 100 };
  if (channel === 'lightness') return fromLightness(colour.h, toLightness(colour).saturation, value / 100, colour.a);
  const [r, g, b] = channels(colour);
  return fromChannels(channel === 'red' ? value : r, channel === 'green' ? value : g, channel === 'blue' ? value : b, colour.a, colour.h);
}
