export type Rgb =readonly [number, number, number];

/** Reads a colour written as #rgb or #rrggbb. Anything else is not a plain colour. */
export function parseHex(value: string): Rgb | undefined {
  const text = value.trim();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(text);
  if (short !== null) {
    return [short[1], short[2], short[3]].map(c => parseInt(`${c}${c}`, 16)) as unknown as Rgb;
  }
  const long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(text);
  if (long !== null) {
    return [long[1], long[2], long[3]].map(c => parseInt(c as string, 16)) as unknown as Rgb;
  }
  return undefined;
}

export function luminance([r, g, b]: Rgb): number {
  const channel = (v: number): number => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** How readable one colour is on another, from 1 (the same colour) to 21 (black on white). */
export function contrast(a: string, b: string): number | undefined {
  const first = parseHex(a);
  const second = parseHex(b);
  if (first === undefined || second === undefined) return undefined;
  const lums = [luminance(first), luminance(second)].sort((x, y) => y - x);
  return ((lums[0] as number) + 0.05) / ((lums[1] as number) + 0.05);
}
