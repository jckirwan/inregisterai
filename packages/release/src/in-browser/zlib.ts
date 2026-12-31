/** `brotliDecompressSync` for the browser build, for reading the sizes of a WOFF2 font. */
import decompress from 'brotli/decompress.js';

export function brotliDecompressSync(bytes: Uint8Array, options: { maxOutputLength: number }): Uint8Array {
  // Written into a buffer of the most it may hold, so a body that unpacks to more is refused.
  return decompress(bytes, options.maxOutputLength);
}
