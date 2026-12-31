declare module 'brotli/dec/streams.js' {
  export class BrotliInput {
    constructor(bytes: Uint8Array);
  }
  export class BrotliOutput {
    constructor(room: Uint8Array);
    buffer: Uint8Array;
    pos: number;
  }
}

declare module 'brotli/dec/decode.js' {
  import type { BrotliInput, BrotliOutput } from 'brotli/dec/streams.js';
  export function BrotliDecompress(input: BrotliInput, output: BrotliOutput): void;
}
