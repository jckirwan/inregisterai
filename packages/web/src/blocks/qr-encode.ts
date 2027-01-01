/**
 * Draws the modules of a QR code, written from the standard for this product: bytes only, at one of the four error correction
 * levels, M unless asked, which reads with about one module in seven lost. The smallest of the forty sizes that holds the value is used.
 */

/** The error correction levels, from the one that loses least to the one that recovers most: about 7, 15, 25 and 30 in 100 modules. */
export const LEVELS = ['low', 'medium', 'quarter', 'high'] as const;
export type Level = (typeof LEVELS)[number];

/** For each level: the error correction bytes in each block by version, how many blocks there are, and its two format bits. */
const TABLES: Readonly<Record<Level, { readonly checks: readonly number[]; readonly blocks: readonly number[]; readonly bits: number }>> = {
  low: {
    bits: 1,
    checks: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    blocks: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  },
  medium: {
    bits: 0,
    checks: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    blocks: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  },
  quarter: {
    bits: 3,
    checks: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    blocks: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  },
  high: {
    bits: 2,
    checks: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    blocks: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
  },
};

/** How many modules of a version carry data and error correction: all of them less the fixed patterns. */
function freeModules(version: number): number {
  let count = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const marks = Math.floor(version / 7) + 2;
    count -= (25 * marks - 10) * marks - 55;
    if (version >= 7) count -= 36;
  }
  return count;
}

/** The product of two numbers of the field of 256, with the polynomial the standard names. */
function times(a: number, b: number): number {
  let out = 0;
  for (let bit = 7; bit >= 0; bit -= 1) {
    out = (out << 1) ^ ((out >>> 7) * 0x11d);
    out ^= ((b >>> bit) & 1) * a;
  }
  return out;
}

/** The Reed-Solomon bytes that follow a block of data. */
export function checkBytes(data: readonly number[], count: number): number[] {
  // The divisor, the product of (x - 2^i), without its leading 1.
  const divisor = Array<number>(count).fill(0);
  divisor[count - 1] = 1;
  let root = 1;
  for (let i = 0; i < count; i += 1) {
    for (let j = 0; j < count; j += 1) divisor[j] = times(divisor[j]!, root) ^ (divisor[j + 1] ?? 0);
    root = times(root, 2);
  }
  const rest = Array<number>(count).fill(0);
  for (const byte of data) {
    const factor = byte ^ rest.shift()!;
    rest.push(0);
    divisor.forEach((one, i) => (rest[i] = rest[i]! ^ times(one, factor)));
  }
  return rest;
}

/** The data bytes with their header and padding, for a version that holds them. */
function dataBytes(value: Uint8Array, version: number, room: number): number[] {
  const bits: number[] = [];
  const put = (number: number, length: number): void => {
    for (let bit = length - 1; bit >= 0; bit -= 1) bits.push((number >>> bit) & 1);
  };
  put(4, 4);
  put(value.length, version < 10 ? 8 : 16);
  for (const byte of value) put(byte, 8);
  put(0, Math.min(4, room * 8 - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  const out: number[] = [];
  for (let at = 0; at < bits.length; at += 8) out.push(Number.parseInt(bits.slice(at, at + 8).join(''), 2));
  for (let pad = 0xec; out.length < room; pad ^= 0xec ^ 0x11) out.push(pad);
  return out;
}

/** The bytes in the order they are laid: one from each block in turn, the data first and then the error correction. */
function interleave(data: readonly number[], version: number, level: Level): number[] {
  const blocks = TABLES[level].blocks[version - 1]!;
  const checks = TABLES[level].checks[version - 1]!;
  const all = Math.floor(freeModules(version) / 8);
  const short = blocks - (all % blocks);
  const length = Math.floor(all / blocks) - checks;
  const parts: number[][] = [];
  for (let i = 0, at = 0; i < blocks; i += 1) {
    const size = length + (i < short ? 0 : 1);
    parts.push(data.slice(at, at + size));
    at += size;
  }
  const extra = parts.map(part => checkBytes(part, checks));
  const out: number[] = [];
  for (let i = 0; i <= length; i += 1) for (const part of parts) if (i < part.length) out.push(part[i]!);
  for (let i = 0; i < checks; i += 1) for (const part of extra) out.push(part[i]!);
  return out;
}

const MASKS: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  x => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** The number with its remainder by a divisor behind it, as the format and version bits are guarded. */
function guarded(number: number, divisor: number, length: number): number {
  let rest = number;
  for (let i = 0; i < length; i += 1) rest = (rest << 1) ^ ((rest >>> (length - 1)) * divisor);
  return (number << length) | rest;
}

/** How hard a drawing is to read, as the standard scores it: long runs, squares, shapes like a finder, and an uneven share. */
function penalty(grid: readonly (readonly boolean[])[]): number {
  const size = grid.length;
  let score = 0;
  let dark = 0;
  const lines = [...grid, ...grid.map((_, x) => grid.map(row => row[x]!))];
  for (const line of lines) {
    let run = 0;
    for (let i = 0; i < size; i += 1) {
      run = i > 0 && line[i] === line[i - 1] ? run + 1 : 1;
      if (run === 5) score += 3;
      else if (run > 5) score += 1;
    }
    const text = `0000${line.map(one => (one ? '1' : '0')).join('')}0000`;
    for (let at = text.indexOf('1011101'); at >= 0; at = text.indexOf('1011101', at + 1)) {
      if (text.slice(at - 4, at) === '0000' || text.slice(at + 7, at + 11) === '0000') score += 40;
    }
  }
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const one = grid[y]![x]!;
      if (one) dark += 1;
      if (x > 0 && y > 0 && one === grid[y]![x - 1] && one === grid[y - 1]![x] && one === grid[y - 1]![x - 1]) score += 3;
    }
  }
  return score + Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
}

/** The modules of the code for a value, a row at a time, `true` where dark. Nothing when the value is too long for any size. */
export function qrModules(value: string, level: Level = 'medium'): readonly (readonly boolean[])[] | undefined {
  const { checks, blocks, bits: levelBits } = TABLES[level];
  const bytes = new TextEncoder().encode(value);
  let version = 1;
  let room = 0;
  for (; version <= 40; version += 1) {
    room = Math.floor(freeModules(version) / 8) - checks[version - 1]! * blocks[version - 1]!;
    if (4 + (version < 10 ? 8 : 16) + bytes.length * 8 <= room * 8) break;
  }
  if (version > 40) return undefined;
  const size = version * 4 + 17;
  const grid = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const fixed = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const set = (x: number, y: number, dark: boolean): void => {
    grid[y]![x] = dark;
    fixed[y]![x] = true;
  };
  for (let i = 0; i < size; i += 1) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  // The three finders, each with the light line round it.
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]] as const) {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const [x, y] = [cx + dx, cy + dy];
        const far = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, far !== 2 && far !== 4);
      }
    }
  }
  // The small marks that hold a larger code straight.
  if (version > 1) {
    const marks = Math.floor(version / 7) + 2;
    const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (marks * 2 - 2)) * 2;
    const places = [6];
    for (let at = size - 7; places.length < marks; at -= step) places.splice(1, 0, at);
    const last = places.length - 1;
    places.forEach((cx, i) => {
      places.forEach((cy, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
        for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      });
    });
  }
  /** Which level and mask, written twice. */
  const format = (mask: number): void => {
    const bits = guarded((levelBits << 3) | mask, 0x537, 10) ^ 0x5412;
    const bit = (i: number): boolean => ((bits >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i += 1) set(8, i, bit(i));
    set(8, 7, bit(6));
    set(8, 8, bit(7));
    set(7, 8, bit(8));
    for (let i = 9; i < 15; i += 1) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i += 1) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i += 1) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  format(0);
  if (version >= 7) {
    const bits = guarded(version, 0x1f25, 12);
    for (let i = 0; i < 18; i += 1) {
      const dark = ((bits >>> i) & 1) === 1;
      const [a, b] = [size - 11 + (i % 3), Math.floor(i / 3)];
      set(a, b, dark);
      set(b, a, dark);
    }
  }
  // The bytes go up and down in columns two wide, from the right, stepping over the timing column.
  const laid = interleave(dataBytes(bytes, version, room), version, level);
  let at = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let row = 0; row < size; row += 1) {
      const y = upward ? size - 1 - row : row;
      for (const x of [right, right - 1]) {
        if (fixed[y]![x]) continue;
        grid[y]![x] = (((laid[at >>> 3] ?? 0) >>> (7 - (at & 7))) & 1) === 1;
        at += 1;
      }
    }
  }
  const flip = (mask: number): void => {
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) if (!fixed[y]![x] && MASKS[mask]!(x, y)) grid[y]![x] = !grid[y]![x];
  };
  let best = 0;
  let least = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < 8; mask += 1) {
    flip(mask);
    format(mask);
    const score = penalty(grid);
    if (score < least) [best, least] = [mask, score];
    flip(mask);
  }
  flip(best);
  format(best);
  return grid;
}
