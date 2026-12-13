/** Reading the scanned project. This package only reads it, and never writes into it. */
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';

const SOURCE = /\.(tsx|ts|jsx|js|mts|mjs)$/;
const IGNORED = ['node_modules', '.git', 'dist', 'build', 'coverage', 'drift-scan'];

export class ProjectError extends Error {}

/** The settings of the scanner's own config file that this tool also needs. Everything else in it is ignored. */
export interface ProjectConfig {
  readonly tokenCss: readonly string[];
  readonly libraries: readonly string[];
}

/** Reads `drift-scan.config.json` from the project, when there is one. The only coupling to the scanner besides findings.json. */
export function readProjectConfig(project: string): ProjectConfig {
  const file = join(project, 'drift-scan.config.json');
  if (!existsSync(file)) return { tokenCss: [], libraries: [] };
  let data: { tokens?: { css?: unknown }; shared?: { packageExports?: { entry?: unknown }[] } };
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new ProjectError(`${file} is not valid JSON.`);
  }
  const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);
  return {
    tokenCss: strings(data.tokens?.css),
    libraries: (data.shared?.packageExports ?? []).flatMap(p => (typeof p.entry === 'string' ? [p.entry] : [])),
  };
}

/** Every file under a folder, relative to it, sorted. A path to one file gives that file. */
export function filesUnder(root: string, matches: (name: string) => boolean): string[] {
  if (!existsSync(root)) return [];
  if (statSync(root).isFile()) return matches(root) ? [root] : [];
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of new Bun.Glob('*').scanSync({ cwd: dir, onlyFiles: false, dot: false })) {
      if (IGNORED.includes(entry)) continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (matches(full)) out.push(full);
    }
  };
  walk(root);
  return out.sort();
}

export const isSource = (name: string): boolean => SOURCE.test(name) && !/\.(test|spec|stories)\./.test(name);
export const isCss = (name: string): boolean => name.endsWith('.css');

/** The token CSS files: those named, or those the config names, relative to the project. Plain paths or folders. */
export function tokenFiles(project: string, named: readonly string[], config: ProjectConfig): string[] {
  const wanted = named.length > 0 ? named.map(p => resolve(p)) : config.tokenCss.map(p => resolve(project, p.replace(/\*.*$/, '')));
  return [...new Set(wanted.flatMap(p => filesUnder(p, isCss)))];
}

/** Says whether `inner` is the same as `outer` or inside it. */
export function isInside(outer: string, inner: string): boolean {
  const path = relative(resolve(outer), resolve(inner));
  return path === '' || (!path.startsWith('..') && !isAbsolute(path));
}

/** The real path of a project file, or undefined when it is missing or its real path is outside the project. A findings file names files by path, so a `..` or a link out is never followed. */
export function projectFile(project: string, file: string): string | undefined {
  const path = join(project, file);
  if (!existsSync(path)) return undefined;
  const real = realpathSync(path);
  return isInside(realpathSync(project), real) && real !== realpathSync(project) ? real : undefined;
}

/** The lines of a project file, or undefined when it cannot be read safely. */
export function projectLines(project: string, file: string): string[] | undefined {
  const path = projectFile(project, file);
  return path === undefined ? undefined : readFileSync(path, 'utf8').split('\n');
}

/** A released library folder: the one given, or its `library/` folder. Refuses a folder that holds no `library.json`. */
export function libraryFolder(path: string): string {
  const given = resolve(path);
  if (existsSync(join(given, 'library.json'))) return given;
  if (existsSync(join(given, 'library', 'library.json'))) return join(given, 'library');
  throw new ProjectError(`There is no released library at ${given}. Give the release folder, or its library folder (the one that holds library.json).`);
}

/** Where a project usually keeps a release: installed as a package, or copied into a folder of its own such as `vendor/`. */
const RELEASE_PACKAGES = [join('node_modules', '@inregister', 'release'), join('node_modules', '@inregisterai', 'release')];

/** The released libraries found in a project: an installed release package, or any `library/library.json` a few folders down. */
export function findReleases(project: string): string[] {
  const found = new Set<string>();
  for (const name of RELEASE_PACKAGES) {
    const folder = join(project, name, 'library');
    if (existsSync(join(folder, 'library.json'))) found.add(realpathSync(folder));
  }
  const walk = (dir: string, depth: number): void => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || IGNORED.includes(entry.name) || entry.name.startsWith('.')) continue;
      const full = join(dir, entry.name);
      if (entry.name === 'library' && existsSync(join(full, 'library.json'))) found.add(realpathSync(full));
      else if (depth > 0) walk(full, depth - 1);
    }
  };
  walk(project, 4);
  return [...found].sort();
}
