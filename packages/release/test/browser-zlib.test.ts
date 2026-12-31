import { expect, test } from 'bun:test';
import { brotliCompressSync, brotliDecompressSync as inNode, constants } from 'node:zlib';
import { brotliDecompressSync } from '../src/in-browser/zlib.ts';

test('the browser build unpacks a font as Node does, and refuses one that holds more than it says (0190)', () => {
  const packed = brotliCompressSync(new Uint8Array(5000).fill(7));
  expect(brotliDecompressSync(packed, { maxOutputLength: 5000 })).toEqual(new Uint8Array(5000).fill(7));
  expect(() => inNode(packed, { maxOutputLength: 100 })).toThrow();
  expect(() => brotliDecompressSync(packed, { maxOutputLength: 100 })).toThrow(RangeError);
});

test('a body far larger than it says is refused at its first part, before the rest is unpacked', () => {
  const packed = brotliCompressSync(new Uint8Array(100_000_000), { params: { [constants.BROTLI_PARAM_QUALITY]: 1 } });
  const start = performance.now();
  expect(() => brotliDecompressSync(packed, { maxOutputLength: 1000 })).toThrow('more than it says');
  // The whole of it takes seconds.
  expect(performance.now() - start).toBeLessThan(500);
});
