/** `brotliDecompressSync` for the browser build, for reading the sizes of a WOFF2 font. */
import { BrotliDecompress } from 'brotli/dec/decode.js';
import { BrotliInput, BrotliOutput } from 'brotli/dec/streams.js';

export function brotliDecompressSync(bytes: Uint8Array, options: { maxOutputLength: number }): Uint8Array {
  const output = new BrotliOutput(new Uint8Array(options.maxOutputLength));
  const room = output.buffer;
  // The decoder swaps in a larger buffer when a body asks for more than it was given, where Node's stops. So the swap is refused,
  // at the first part of the body that asks for it, and no more is unpacked.
  Object.defineProperty(output, 'buffer', {
    get: () => room,
    set: () => {
      throw new RangeError('The font unpacks to more than it says it holds.');
    },
  });
  BrotliDecompress(new BrotliInput(bytes), output);
  return room.subarray(0, output.pos);
}
