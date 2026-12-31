import { expect, test } from 'bun:test';
import { brotliCompressSync, brotliDecompressSync as inNode } from 'node:zlib';
import { brotliDecompressSync } from '../src/in-browser/zlib.ts';

test('the browser build unpacks a font as Node does, and refuses one that holds more than it says (0190)', () => {
  const packed = brotliCompressSync(new Uint8Array(5000).fill(7));
  expect(brotliDecompressSync(packed, { maxOutputLength: 5000 })).toEqual(new Uint8Array(5000).fill(7));
  expect(() => inNode(packed, { maxOutputLength: 100 })).toThrow();
  expect(() => brotliDecompressSync(packed, { maxOutputLength: 100 })).toThrow(RangeError);
});
