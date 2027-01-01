import { join } from 'node:path';
import type { BunPlugin } from 'bun';

/** What stands in for each module of Node in the browser build of the generator and the check (0190). */
const STAND_INS: Readonly<Record<string, string>> = {
  fs: 'files.ts',
  path: 'path.ts',
  crypto: 'crypto.ts',
  zlib: 'zlib.ts',
  url: 'node-rest.ts',
  module: 'node-rest.ts',
  child_process: 'node-rest.ts',
  os: 'node-rest.ts',
};

export const inBrowser: BunPlugin = {
  name: 'in-browser',
  setup(build) {
    build.onResolve({ filter: /^node:/ }, ({ path }) => {
      const file = STAND_INS[path.slice('node:'.length)];
      if (file === undefined) throw new Error(`The browser build has nothing to stand in for "${path}".`);
      return { path: join(import.meta.dir, file) };
    });
  },
};
