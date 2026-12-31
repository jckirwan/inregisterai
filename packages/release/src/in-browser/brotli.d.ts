declare module 'brotli/decompress.js' {
  export default function decompress(bytes: Uint8Array, outputSize: number): Uint8Array;
}
