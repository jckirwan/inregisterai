/** Reading the scanned project. This package only reads it, and never writes into it. */
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

const SOURCE = /\.(tsx|ts|jsx|js|mts|mjs)$/;
const IGNORED = ['node_modules', '.git', 'dist', 'build', 'coverage', 'drift-scan'];

export class ProjectError extends Error {}

/** The settings of the scanner's own config file that this tool also needs. Everything else in it is ignored. */
export interface ProjectConfig {
  readonly tokenCss: readonly string[];
  readonly libraries: readonly string[];
  /** Module specifiers the scan counts as shared, such as `@/components/ui/*`. */
  readonly importSources: readonly string[];
  /** The tag the project's shared library uses for a role, such as `button`: `Button`. */
  readonly roles: Readonly<Record<string, string>>;
  /** Where the shared package is imported from, when the config names exactly one. */
  readonly importPath?: string;
}

/** Reads `drift-scan.config.json` from the project, when there is one. The only coupling to the scanner besides findings.json. */
export function readProjectConfig(project: string): ProjectConfig {
  const file = join(project, 'drift-scan.config.json');
  if (!existsSync(file)) return { tokenCss: [], libraries: [], importSources: [], roles: {} };
  let data: { tokens?: { css?: unknown }; shared?: { packageExports?: { entry?: unknown; importPath?: unknown }[]; importSources?: unknown; roles?: Record<string, unknown> } };
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new ProjectError(`${file} is not valid JSON.`);
  }
  const exports = data.shared?.packageExports ?? [];
  const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);
  return {
    tokenCss: strings(data.tokens?.css),
    libraries: (data.shared?.packageExports ?? []).flatMap(p => (typeof p.entry === 'string' ? [p.entry] : [])),
    importSources: strings(data.shared?.importSources),
    roles: Object.fromEntries(Object.entries(data.shared?.roles ?? {}).filter((pair): pair is [string, string] => typeof pair[1] === 'string')),
    ...(exports.length === 1 && typeof exports[0]?.importPath === 'string' ? { importPath: exports[0].importPath } : {}),
  };
}

/** The `paths` a project's tsconfig or jsconfig gives for module aliases, as `[prefix, folders]`, with the folder the paths are from. */
export function pathAliases(project: string): { prefix: string; folders: string[] }[] {
  for (const name of ['tsconfig.json', 'tsconfig.app.json', 'jsconfig.json']) {
    const file = join(project, name);
    if (!existsSync(file)) continue;
    try {
      const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1');
      const options = (JSON.parse(text) as { compilerOptions?: { baseUrl?: string; paths?: Record<string, string[]> } }).compilerOptions;
      const base = resolve(project, options?.baseUrl ?? '.');
      const found = Object.entries(options?.paths ?? {}).map(([key, targets]) => ({
        prefix: key.replace(/\*$/, ''),
        folders: targets.map(target => resolve(base, target.replace(/\*$/, ''))),
      }));
      if (found.length > 0) return found;
    } catch {
      // A config that is not plain JSON is not read: the usual aliases are tried instead.
    }
  }
  return [];
}

/**
 * The folders a project's `shared.importSources` name, so the components in them can be read.
 * A specifier is a relative path, a module alias from the project's tsconfig (or the usual `@/` and `~/`, which stand for `src/`), or a path from the project's root.
 * Patterns with `*` name the folder before the `*`; a leading `!` leaves one out; a package from node_modules is never read.
 */
export function importSourceFolders(project: string, specifiers: readonly string[]): string[] {
  const root = resolve(project);
  const aliases = pathAliases(root);
  const found = new Set<string>();
  for (const specifier of specifiers) {
    if (specifier.startsWith('!')) continue;
    const plain = specifier.replace(/\/?\*.*$/, '');
    if (plain === '') continue;
    const candidates: string[] = [];
    if (plain.startsWith('.')) candidates.push(resolve(root, plain));
    for (const alias of aliases) if (plain.startsWith(alias.prefix) && alias.prefix !== '') for (const folder of alias.folders) candidates.push(join(folder, plain.slice(alias.prefix.length)));
    const bare = plain.replace(/^[@~]\//, '');
    if (bare !== plain) candidates.push(join(root, 'src', bare), join(root, bare));
    else if (!plain.startsWith('@')) candidates.push(join(root, plain), join(root, 'src', plain));
    for (const candidate of candidates) {
      if (!isInside(root, candidate) || candidate.split(sep).includes('node_modules')) continue;
      if (existsSync(candidate) && statSync(candidate).isDirectory()) found.add(candidate);
    }
  }
  return [...found].sort();
}

/** Every file under a folder, sorted. A path to one file gives that file. A link out of the folder, to nowhere or back up is passed over. */
export function filesUnder(root: string, matches: (name: string) => boolean): string[] {
  if (!existsSync(root)) return [];
  if (statSync(root).isFile()) return matches(root) ? [root] : [];
  const out: string[] = [];
  const top = realpathSync(root);
  const walk = (dir: string, above: ReadonlySet<string>): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || IGNORED.includes(entry.name)) continue;
      const full = join(dir, entry.name);
      let real: string;
      try {
        real = realpathSync(full);
      } catch {
        continue;
      }
      if (entry.isSymbolicLink() && (!isInside(top, real) || above.has(real))) continue;
      if (statSync(full).isDirectory()) walk(full, new Set([...above, real]));
      else if (matches(full)) out.push(full);
    }
  };
  walk(root, new Set([top]));
  return out.sort();
}

export const isSource = (name: string): boolean => SOURCE.test(name) && !/\.(test|spec|stories)\./.test(name);
/** A file that may call a backend or hold a GraphQL operation: source, Vue and Svelte files, and GraphQL documents. */
export const isApiSource = (name: string): boolean => /\.(tsx|ts|jsx|js|mts|mjs|vue|svelte|graphql|gql)$/.test(name) && !/\.(test|spec|stories)\./.test(name);

/**
 * The `composer.json` that requires Laravel, in the project's folder or the one above, by its path from the project.
 * Only the names under `require` are read, and nothing else in the file goes anywhere.
 */
export function laravelComposer(project: string): string | undefined {
  return ['composer.json', '../composer.json'].find(name => {
    try {
      const data = JSON.parse(readFileSync(join(project, name), 'utf8')) as { require?: unknown } | null;
      return typeof data?.require === 'object' && data.require !== null && Object.keys(data.require).includes('laravel/framework');
    } catch {
      return false;
    }
  });
}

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
