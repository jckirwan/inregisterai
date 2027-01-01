/** The last of Node the generator names: where its own file is, how to find an installed package, and how to start a process. A browser has neither. */
export const fileURLToPath = (url: string): string => new URL(url).pathname;

export const pathToFileURL = (path: string): URL => new URL(path, 'file:///');

/** A browser has no folder for passing things. */
export const tmpdir = (): string => '/tmp';

/** No process is started in a browser, so what would have asked one of it does without (0221). */
export const spawnSync = (): { status: number; stdout: string } => ({ status: 1, stdout: '' });

export const createRequire = (): { resolve(name: string): string } => ({
  resolve(name: string): string {
    throw new Error(`No package is installed in a browser: ${name}.`);
  },
});
