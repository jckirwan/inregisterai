/** `brotliDecompressSync` for the browser build, for reading the sizes of a WOFF2 font. */
import decompress from 'brotli/decompress.js';

export function brotliDecompressSync(bytes: Uint8Array, options: { maxOutputLength: number }): Uint8Array {
  // This one grows its buffer past the size it is told, where Node's stops. So a body that unpacks to more is refused after.
  const unpacked = decompress(bytes, options.maxOutputLength);
  if (unpacked.length > options.maxOutputLength) throw new RangeError('The font unpacks to more than it says it holds.');
  return unpacked;
}
