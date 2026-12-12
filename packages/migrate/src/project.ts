/** Reading the scanned project. This package only reads it, and never writes into it. */
import { existsSync, readFileSync, statSync } from 'node:fs';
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
