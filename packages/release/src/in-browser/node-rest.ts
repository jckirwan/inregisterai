/** The last of Node the generator names: where its own file is, and how to find an installed package. A browser has neither. */
export const fileURLToPath = (url: string): string => new URL(url).pathname;

export const createRequire = (): { resolve(name: string): string } => ({
  resolve(name: string): string {
    throw new Error(`No package is installed in a browser: ${name}.`);
  },
});
