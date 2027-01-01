/**
 * The files the generator and the check read in a browser (record 0190): a folder held in memory, under paths that start
 * with `/`. It stands in for `node:fs` in the browser build, with only what reading a definition asks for.
 */
const held = new Map<string, Uint8Array>();
const folders = new Map<string, Set<string>>();

/** Takes away every file, then holds these. A path is absolute. */
export function mount(files: Iterable<readonly [string, Uint8Array]>): void {
  held.clear();
  folders.clear();
  folders.set('/', new Set());
  for (const [path, bytes] of files) {
    held.set(path, bytes);
    let at = path;
    while (at !== '/') {
      const cut = at.lastIndexOf('/');
      const above = cut === 0 ? '/' : at.slice(0, cut);
      const inside = folders.get(above) ?? new Set();
      inside.add(at.slice(cut + 1));
      folders.set(above, inside);
      at = above;
    }
  }
}

const absent = (path: string): Error => Object.assign(new Error(`There is no file at ${path}.`), { code: 'ENOENT' });
const tidy = (path: string): string => (path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path);

export const existsSync = (path: string): boolean => held.has(tidy(path)) || folders.has(tidy(path));

export function readFileSync(path: string, encoding: 'utf8'): string;
export function readFileSync(path: string): Uint8Array;
export function readFileSync(path: string, encoding?: 'utf8'): string | Uint8Array {
  const bytes = held.get(tidy(path));
  if (bytes === undefined) throw absent(path);
  return encoding === undefined ? bytes : new TextDecoder().decode(bytes);
}

interface Entry {
  readonly name: string;
  isDirectory(): boolean;
  isFile(): boolean;
}

export function readdirSync(path: string): string[];
export function readdirSync(path: string, options: { withFileTypes: true }): Entry[];
export function readdirSync(path: string, options?: { withFileTypes: true }): string[] | Entry[] {
  const inside = folders.get(tidy(path));
  if (inside === undefined) throw absent(path);
  const names = [...inside].sort();
  if (options === undefined) return names;
  return names.map(name => {
    const folder = folders.has(`${tidy(path) === '/' ? '' : tidy(path)}/${name}`);
    return { name, isDirectory: () => folder, isFile: () => !folder };
  });
}

interface Stats {
  readonly size: number;
  isFile(): boolean;
  isDirectory(): boolean;
  isSymbolicLink(): boolean;
}

export function statSync(path: string): Stats {
  const bytes = held.get(tidy(path));
  if (bytes === undefined && !folders.has(tidy(path))) throw absent(path);
  return { size: bytes?.length ?? 0, isFile: () => bytes !== undefined, isDirectory: () => bytes === undefined, isSymbolicLink: () => false };
}

/** Nothing here is a link. */
export const lstatSync = (path: string, options?: { throwIfNoEntry?: boolean }): Stats | undefined => (options?.throwIfNoEntry === false && !existsSync(path) ? undefined : statSync(path));

export const realpathSync = Object.assign(
  (path: string): string => {
    if (!existsSync(path)) throw absent(path);
    return tidy(path);
  },
  { native: (path: string): string => realpathSync(path) },
);

const readOnly = (): never => {
  throw new Error('The browser build writes no file. It gives back what it would write.');
};
export const writeFileSync = readOnly;
export const mkdirSync = readOnly;
export const mkdtempSync = readOnly;
export const rmSync = readOnly;
export const rmdirSync = readOnly;
