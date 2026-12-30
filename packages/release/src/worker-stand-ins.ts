import type { BunPlugin } from 'bun';

/**
 * What stands in for Node's own modules where the server document runs in a browser's worker (0170). Drawing uses almost none of them:
 * happy-dom names them for fetching, files, sockets and frames, and a drawing does none of those. So each is as little as lets the code
 * be read, and anything that would reach the network, a file or another process is not there at all.
 */
const NOTHING = 'const absent = name => () => { throw new Error(`The block drawer has no ${name}: it reaches no network and no file.`); };';
const STAND_INS: Readonly<Record<string, string>> = {
  buffer: `export const Blob = globalThis.Blob; export const Buffer = { from: of => new Uint8Array(typeof of === 'string' ? 0 : of), alloc: size => new Uint8Array(size), concat: () => new Uint8Array(0), isBuffer: () => false };`,
  child_process: 'export default {};',
  crypto: `${NOTHING} export const webcrypto = globalThis.crypto; export default { webcrypto, randomUUID: absent('crypto'), createHash: absent('crypto') };`,
  fs: 'export default { promises: {} };',
  http: 'export default {};',
  https: 'export default {};',
  net: 'export const isIP = () => 0;',
  path: `${NOTHING} export default { join: absent('path'), resolve: absent('path') };`,
  perf_hooks: 'export const PerformanceObserver = globalThis.PerformanceObserver; export const PerformanceEntry = globalThis.PerformanceEntry;',
  stream: 'class Stream {} class Part extends Stream {} export { Part as Readable, Part as Writable, Part as Transform, Part as PassThrough }; export default Object.assign(Stream, { Stream, Readable: Part, Writable: Part, Transform: Part, PassThrough: Part });',
  'stream/web': 'export const ReadableStream = globalThis.ReadableStream;',
  url: 'export const URL = globalThis.URL; export const URLSearchParams = globalThis.URLSearchParams; export const domainToASCII = name => name;',
  util: 'export const TextEncoder = globalThis.TextEncoder; export const TextDecoder = globalThis.TextDecoder;',
  vm: 'export class Script { runInContext() {} } export default { Script, isContext: () => true, createContext: context => context };',
  ws: 'export default class {}',
  zlib: 'export default {};',
};

export const workerStandIns: BunPlugin = {
  name: 'worker-stand-ins',
  setup(build) {
    const named = new RegExp(`^(node:)?(${Object.keys(STAND_INS).join('|')})$`);
    build.onResolve({ filter: named }, ({ path }) => ({ path: path.replace(/^node:/, ''), namespace: 'stand-in' }));
    build.onLoad({ filter: /.*/, namespace: 'stand-in' }, ({ path }) => ({ contents: STAND_INS[path] ?? '', loader: 'js' }));
  },
};
