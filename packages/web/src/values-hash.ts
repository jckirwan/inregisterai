/**
 * One hash of the values a block was drawn with (0170). A site keeps it beside the HTML it saved. When the hash of the values it holds
 * now is another one, the HTML is of other values, and the browser draws the block instead. It finds HTML that is out of date. It is no
 * proof of who made the HTML, since whoever sends the HTML can send the hash too.
 *
 * Written so that any language gives the same answer, PHP above all, where `{}` and `[]` are one thing once JSON is read:
 *
 *   1. JSON with no space in it, each object's names in the order of their characters.
 *   2. What is `undefined` is left out. An empty object is written `[]`, and so is one whose names are 0, 1, 2 and so on, as a list.
 *   3. A string is written as JSON.stringify writes it: only `"`, `\` and the control characters are escaped.
 *   4. Of that text, as UTF-8, the SHA-256, in lower-case hex.
 */
import type { BlockOnPage } from './render/draw-block.ts';

/** What the hash is of: the block and its id, its values, and the language and region it is written in. */
export type HashedValues = BlockOnPage & { readonly language: string; readonly region?: string };

/** In the order of their characters, as bytes sorted in UTF-8 are. JavaScript's own order differs past U+FFFF. */
function byCharacter(one: string, two: string): number {
  const [a, b] = [Array.from(one, char => char.codePointAt(0) ?? 0), Array.from(two, char => char.codePointAt(0) ?? 0)];
  for (let at = 0; at < Math.min(a.length, b.length); at += 1) if (a[at] !== b[at]) return (a[at] ?? 0) - (b[at] ?? 0);
  return a.length - b.length;
}

/** A value as the text that is hashed. */
export function canonicalText(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(one => canonicalText(one ?? null)).join(',')}]`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value) ?? 'null';
  const fields = Object.entries(value).filter(([, one]) => one !== undefined);
  if (fields.every(([name], index) => name === String(index))) return `[${fields.map(([, one]) => canonicalText(one)).join(',')}]`;
  return `{${fields.sort(([one], [two]) => byCharacter(one, two)).map(([name, one]) => `${JSON.stringify(name)}:${canonicalText(one)}`).join(',')}}`;
}

/** The hash of a block's values: 64 characters of lower-case hex. Anything else given beside them is not part of it. */
export function valuesHash({ id, block, props, text, slots, language, region }: HashedValues): string {
  return sha256(canonicalText({ id, block, props: props ?? {}, text: text ?? {}, slots: slots ?? {}, language, region: region ?? '' }));
}

/** The first 32 bits of what is left of a prime's root after the whole number, for the first 64 primes: the cube roots, and the square roots of the first 8. */
const [ROUNDS, START] = ((): [Uint32Array, Uint32Array] => {
  const primes: number[] = [];
  for (let next = 2; primes.length < 64; next += 1) if (primes.every(prime => next % prime !== 0)) primes.push(next);
  const part = (root: number): number => (root % 1) * 2 ** 32;
  return [Uint32Array.from(primes, prime => part(Math.cbrt(prime))), Uint32Array.from(primes.slice(0, 8), prime => part(Math.sqrt(prime)))];
})();

/** SHA-256 (FIPS 180-4). A browser has its own only on an https page, and an editor on a site being built may not be on one. */
export function sha256(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const padded = new DataView(new ArrayBuffer((((bytes.length + 8) >> 6) + 1) << 6));
  bytes.forEach((byte, at) => padded.setUint8(at, byte));
  padded.setUint8(bytes.length, 0x80);
  padded.setUint32(padded.byteLength - 8, Math.floor(bytes.length / 2 ** 29));
  padded.setUint32(padded.byteLength - 4, bytes.length << 3);
  const state = Uint32Array.from(START);
  const words = new Uint32Array(64);
  const turn = (word: number, by: number): number => (word >>> by) | (word << (32 - by));
  const w = (at: number): number => words[at] as number;
  for (let block = 0; block < padded.byteLength; block += 64) {
    for (let at = 0; at < 16; at += 1) words[at] = padded.getUint32(block + at * 4);
    for (let at = 16; at < 64; at += 1) {
      const [one, two] = [w(at - 15), w(at - 2)];
      words[at] = w(at - 16) + (turn(one, 7) ^ turn(one, 18) ^ (one >>> 3)) + w(at - 7) + (turn(two, 17) ^ turn(two, 19) ^ (two >>> 10));
    }
    let [a, b, c, d, e, f, g, h] = state as unknown as [number, number, number, number, number, number, number, number];
    for (let at = 0; at < 64; at += 1) {
      const first = (h + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + (ROUNDS[at] as number) + w(at)) | 0;
      const second = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [h, g, f, e, d, c, b, a] = [g, f, e, (d + first) | 0, c, b, a, (first + second) | 0];
    }
    [a, b, c, d, e, f, g, h].forEach((word, at) => void (state[at] = (state[at] as number) + word));
  }
  return Array.from(state, word => word.toString(16).padStart(8, '0')).join('');
}
