/**
 * The QR code read back by a reader written here from the standard, sharing nothing with the encoder: its own field of 256,
 * its own map of the fixed patterns and its own table of blocks.
 */
import { describe, expect, test } from 'bun:test';
import { qrModules } from '../src/blocks/qr-encode.ts';

/** Level M, for the sizes read here: all codewords, error correction codewords in a block, blocks, and where the small marks stand. */
const SIZES: Readonly<Record<number, { all: number; checks: number; blocks: number; marks: readonly number[] }>> = {
  1: { all: 26, checks: 10, blocks: 1, marks: [] },
  2: { all: 44, checks: 16, blocks: 1, marks: [6, 18] },
  5: { all: 134, checks: 24, blocks: 2, marks: [6, 30] },
  7: { all: 196, checks: 18, blocks: 4, marks: [6, 22, 38] },
  10: { all: 346, checks: 26, blocks: 5, marks: [6, 28, 50] },
  25: { all: 1588, checks: 28, blocks: 21, marks: [6, 32, 58, 84, 110] },
};

const EXP: number[] = [];
for (let i = 0, value = 1; i < 255; i += 1) {
  EXP.push(value);
  value <<= 1;
  if (value > 255) value ^= 0x11d;
}
const times = (a: number, b: number): number => (a === 0 || b === 0 ? 0 : EXP[(EXP.indexOf(a) + EXP.indexOf(b)) % 255]!);
/** Every one is nought for a block with no error in it. */
const syndromes = (block: readonly number[], count: number): number[] => Array.from({ length: count }, (_, i) => block.reduce((sum, byte) => times(sum, EXP[i]!) ^ byte, 0));

/** The mask in use, from the two copies of the fifteen format bits, each checked against its own guard. */
function maskOf(grid: readonly (readonly boolean[])[]): number {
  const size = grid.length;
  const at = (x: number, y: number): number => (grid[y]![x] ? 1 : 0);
  const first = [...[0, 1, 2, 3, 4, 5].map(i => at(8, i)), at(8, 7), at(8, 8), at(7, 8), ...[9, 10, 11, 12, 13, 14].map(i => at(14 - i, 8))];
  const second = [...[0, 1, 2, 3, 4, 5, 6, 7].map(i => at(size - 1 - i, 8)), ...[8, 9, 10, 11, 12, 13, 14].map(i => at(8, size - 15 + i))];
  expect(second).toEqual(first);
  const word = first.reduce((sum, bit, i) => sum | (bit << i), 0) ^ 0x5412;
  let rest = word;
  for (let bit = 14; bit >= 10; bit -= 1) if ((rest >>> bit) & 1) rest ^= 0x537 << (bit - 10);
  expect(rest).toBe(0);
  // Level M is written as two noughts.
  expect(word >>> 13).toBe(0);
  return (word >>> 10) & 7;
}

const FLIPS: readonly ((row: number, column: number) => boolean)[] = [
  (i, j) => (i + j) % 2 === 0,
  i => i % 2 === 0,
  (_, j) => j % 3 === 0,
  (i, j) => (i + j) % 3 === 0,
  (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
  (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
  (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0,
  (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2 === 0,
];

function read(grid: readonly (readonly boolean[])[]): { text: string; version: number } {
  const size = grid.length;
  const version = (size - 17) / 4;
  const { all, checks, blocks, marks } = SIZES[version]!;
  const end = marks.length - 1;
  const fixed = (x: number, y: number): boolean =>
    // Finders with their light lines and the format bits beside them, then the timing lines.
    (x < 9 && y < 9) || (x >= size - 8 && y < 9) || (x < 9 && y >= size - 8) || x === 6 || y === 6 ||
    (version >= 7 && ((x >= size - 11 && y < 6) || (y >= size - 11 && x < 6))) ||
    marks.some((cx, i) => marks.some((cy, j) => !((i === 0 && j === 0) || (i === 0 && j === end) || (i === end && j === 0)) && Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2));
  const flip = FLIPS[maskOf(grid)]!;
  const bits: number[] = [];
  let up = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right -= 1;
    for (let step = 0; step < size; step += 1) {
      const y = up ? size - 1 - step : step;
      for (const x of [right, right - 1]) if (!fixed(x, y)) bits.push((grid[y]![x] ? 1 : 0) ^ (flip(y, x) ? 1 : 0));
    }
    up = !up;
  }
  const laid = Array.from({ length: all }, (_, i) => Number.parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  // One codeword from each block in turn, the longer blocks last, then the error correction the same way.
  const held = all - checks * blocks;
  const long = held % blocks;
  const lengths = Array.from({ length: blocks }, (_, i) => Math.floor(held / blocks) + (i >= blocks - long ? 1 : 0));
  const parts = lengths.map((): number[] => []);
  let at = 0;
  for (let i = 0; i < Math.max(...lengths); i += 1) parts.forEach((part, n) => i < lengths[n]! && part.push(laid[at++]!));
  const guards = parts.map((): number[] => []);
  for (let i = 0; i < checks; i += 1) for (const guard of guards) guard.push(laid[at++]!);
  parts.forEach((part, n) => expect(syndromes([...part, ...guards[n]!], checks).every(one => one === 0)).toBe(true));
  const stream = parts.flat().map(byte => byte.toString(2).padStart(8, '0')).join('');
  const take = (from: number, length: number): number => Number.parseInt(stream.slice(from, from + length), 2);
  expect(take(0, 4)).toBe(4);
  const wide = version < 10 ? 8 : 16;
  const bytes = Uint8Array.from({ length: take(4, wide) }, (_, i) => take(4 + wide + i * 8, 8));
  return { text: new TextDecoder().decode(bytes), version };
}

describe('a QR code read back', () => {
  const cases: readonly [number, string][] = [
    [1, 'ticket 42'],
    [2, 'https://example.org/a'],
    [5, 'https://example.org/' + 'seat-'.repeat(12)],
    [7, 'x'.repeat(110)],
    [10, 'Ünïcode and 漢字, '.repeat(7)],
    [25, 'https://example.org/?q=' + '0123456789'.repeat(95)],
  ];
  for (const [version, value] of cases) {
    test(`version ${version} gives back the value`, () => {
      const out = read(qrModules(value)!);
      expect(out.version).toBe(version);
      expect(out.text).toBe(value);
    });
  }
});
