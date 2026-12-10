/**
 * What counts as shared in a codebase: the components a file imports from a shared source,
 * and the exports of a component package. Read with patterns, not a parser.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { ConfigError } from './config.ts';
import type { ResolvedConfig, Role } from './config.ts';
import { globToRegExp, normalisePattern } from './glob.ts';
import type { SharedEntry } from './types.ts';

export interface ImportOf {
  readonly specifier: string;
  /** The exported name, `default` for a default import, or `*` for a namespace. */
  readonly imported: string;
}

const IMPORT = /\bimport\s+(type\s+)?([\w$*{},\s]+?)\s+from\s+['"]([^'"]+)['"]/g;

/** Every name a file imports, by its local name. Type-only imports are left out. */
export function readImports(source: string): Map<string, ImportOf> {
  const found = new Map<string, ImportOf>();
  IMPORT.lastIndex = 0;
  for (let match = IMPORT.exec(source); match !== null; match = IMPORT.exec(source)) {
    if (match[1] !== undefined) continue;
    const clause = match[2] ?? '';
    const specifier = match[3] ?? '';
    const braces = /\{([^}]*)\}/.exec(clause);
    const outside = clause.replace(/\{[^}]*\}/, ' ');
    const namespace = /\*\s*as\s+([\w$]+)/.exec(outside);
    if (namespace?.[1] !== undefined) found.set(namespace[1], { specifier, imported: '*' });
    const defaultName = /^\s*([\w$]+)/.exec(outside.replace(/\*\s*as\s+[\w$]+/, ''));
    if (defaultName?.[1] !== undefined) found.set(defaultName[1], { specifier, imported: 'default' });
    for (const part of (braces?.[1] ?? '').split(',')) {
      const named = /^\s*(type\s+)?([\w$]+)(?:\s+as\s+([\w$]+))?\s*$/.exec(part);
      if (named === null || named[1] !== undefined || named[2] === undefined) continue;
      found.set(named[3] ?? named[2], { specifier, imported: named[2] });
    }
  }
  return found;
}

/** Says whether a module specifier is shared. A pattern starting with `!` leaves matching ones out. */
export function isSharedSource(specifier: string, patterns: readonly string[]): boolean {
  let shared = false;
  for (const pattern of patterns) {
    if (pattern.startsWith('!')) {
      if (globToRegExp(pattern.slice(1)).test(specifier)) return false;
    } else if (globToRegExp(pattern).test(specifier)) shared = true;
  }
  return shared;
}

// ---- package exports ----------------------------------------------------------------------------------------

const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mts', '.mjs'];

/** Finds the file a relative import points at, trying the usual extensions and index files. */
function resolveModule(from: string, specifier: string): string | null {
  const base = resolve(dirname(from), specifier);
  const stem = SOURCE_EXTENSIONS.includes(extname(base)) ? base.slice(0, -extname(base).length) : base;
  const candidates = [base, ...SOURCE_EXTENSIONS.map(ext => stem + ext), ...SOURCE_EXTENSIONS.map(ext => join(base, `index${ext}`))];
  for (const candidate of candidates) if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  return null;
}

/** A component name: starts with a capital and has a lower-case letter, so `API_URL` is not one. */
function isComponentName(name: string): boolean {
  return /^[A-Z][A-Za-z0-9]*$/.test(name) && /[a-z]/.test(name);
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

/** The value names a file exports, following relative `export *` re-exports. */
function exportedNames(file: string, seen: Set<string>): string[] {
  if (seen.has(file)) return [];
  seen.add(file);
  const source = stripComments(readFileSync(file, 'utf8'));
  const names: string[] = [];
  for (const match of source.matchAll(/\bexport\s+\*\s+as\s+([\w$]+)\s+from\s+['"][^'"]+['"]/g)) names.push(match[1] ?? '');
  for (const match of source.matchAll(/\bexport\s+\*\s+from\s+['"](\.[^'"]*)['"]/g)) {
    const target = resolveModule(file, match[1] ?? '');
    if (target !== null) names.push(...exportedNames(target, seen));
  }
  for (const match of source.matchAll(/\bexport\s+(type\s+)?\{([^}]*)\}/g)) {
    if (match[1] !== undefined) continue;
    for (const part of (match[2] ?? '').split(',')) {
      const named = /^\s*(type\s+)?([\w$]+)(?:\s+as\s+([\w$]+))?\s*$/.exec(part);
      if (named === null || named[1] !== undefined || named[2] === undefined) continue;
      names.push(named[3] ?? named[2]);
    }
  }
  for (const match of source.matchAll(/\bexport\s+(?:declare\s+)?(?:async\s+)?(?:function\s*\*?|const|let|var|class|enum|abstract\s+class)\s+([\w$]+)/g)) {
    names.push(match[1] ?? '');
  }
  return names;
}

/** Every file under a folder whose path matches a pattern. */
function filesMatching(pattern: string): string[] {
  const normal = normalisePattern(pattern);
  const wild = normal.search(/[*?]/);
  const root = wild === -1 ? normal : normal.slice(0, normal.lastIndexOf('/', wild) + 1);
  const matcher = globToRegExp(normal);
  const found: string[] = [];
  const visit = (dir: string): void => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (matcher.test(normalisePattern(path))) found.push(path);
    }
  };
  if (wild === -1) return existsSync(root) ? [root] : [];
  visit(root);
  return found;
}

/**
 * The shared entries of a component package: every component its entry file exports, at level `atom`,
 * and every component in the files `composites` matches, at level `molecule`, imported from `<importPath>/composites/<folder>`.
 */
export function readPackageExports(entry: string, importPath: string, composites?: string): SharedEntry[] {
  if (!existsSync(entry)) throw new ConfigError(`shared.packageExports names ${entry}, but there is no file there.`);
  const entries = new Map<string, SharedEntry>();
  for (const name of exportedNames(entry, new Set())) {
    if (isComponentName(name) && !entries.has(name)) entries.set(name, { name, purpose: '', level: 'atom', importPath });
  }
  if (composites !== undefined) {
    for (const file of filesMatching(composites)) {
      const stem = basename(file, extname(file));
      const folder = stem === 'index' ? basename(dirname(file)) : stem;
      for (const name of exportedNames(file, new Set())) {
        if (isComponentName(name)) entries.set(name, { name, purpose: '', level: 'molecule', importPath: `${importPath}/composites/${folder}` });
      }
    }
  }
  return [...entries.values()];
}

/** The whole shared list: the entries given, then each package's exports. An earlier entry wins over a later one with the same name. */
export function sharedEntries(config: ResolvedConfig): SharedEntry[] {
  const all = [...config.shared.list, ...config.shared.packageExports.flatMap(item => readPackageExports(item.entry, item.importPath, item.composites))];
  const byName = new Map<string, SharedEntry>();
  for (const entry of all) if (!byName.has(entry.name)) byName.set(entry.name, entry);
  return [...byName.values()];
}

/** The shared sources: those set, plus every package's and every entry's import path, with its subpaths. */
export function sharedSources(config: ResolvedConfig, entries: readonly SharedEntry[]): string[] {
  const paths = new Set([...config.shared.packageExports.map(item => item.importPath), ...entries.flatMap(entry => (entry.importPath === undefined ? [] : [entry.importPath]))]);
  // Exclusions go last so a `!` pattern in the settings still leaves its source out.
  return [...[...paths].flatMap(path => [path, `${path}/**`]), ...config.shared.importSources];
}

// ---- roles --------------------------------------------------------------------------------------------------

/** The names a library usually gives the component for each role, in order of preference. */
const ROLE_NAMES: Readonly<Record<Role, readonly string[]>> = {
  button: ['Button'],
  'text-field': ['TextField', 'TextInput', 'Input'],
  heading: ['Heading'],
  card: ['Card'],
};

/** The shared entry that plays a role. A role set in the settings wins. Without one, the usual names are tried in order. */
export function resolveRole(role: Role, config: ResolvedConfig, entries: readonly SharedEntry[]): SharedEntry | undefined {
  const set = config.shared.roles[role];
  if (set !== undefined) return entries.find(entry => entry.name === set);
  for (const name of ROLE_NAMES[role]) {
    const found = entries.find(entry => entry.name === name);
    if (found !== undefined) return found;
  }
  return undefined;
}
