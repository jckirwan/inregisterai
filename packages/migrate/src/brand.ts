import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { colourOf } from './draft.ts';
import type { FindingsFile } from './findings.ts';

const DECLARATION = /(--[\w-]+)\s*:\s*([^;{}]+);/g;
const IMPORT = /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?[^;]*;/g;

/** The files an `@import` names on this machine: a path starting with `.` or `/`. A web address or a package name is not followed. */
function localImport(from: string, target: string): string | undefined {
  if (!target.startsWith('.') && !target.startsWith('/')) return undefined;
  const path = resolve(dirname(from), target);
  for (const candidate of [path, `${path}.css`]) if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  return undefined;
}

/**
 * Every custom property the token CSS sets, and every file that was read to find them.
 * A local `@import` is followed, once for each file, and what it brings in comes before the file's own settings, as in a browser.
 * A later setting wins over an earlier one.
 */
export function readTokenFiles(files: readonly string[]): { tokens: Map<string, string>; read: string[] } {
  const tokens = new Map<string, string>();
  const read: string[] = [];
  const seen = new Set<string>();
  const visit = (file: string): void => {
    const path = resolve(file);
    if (seen.has(path)) return;
    seen.add(path);
    read.push(path);
    const text = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    IMPORT.lastIndex = 0;
    for (let m = IMPORT.exec(text); m !== null; m = IMPORT.exec(text)) {
      const next = localImport(path, m[1] ?? '');
      if (next !== undefined) visit(next);
    }
    const own = text.replace(IMPORT, '');
    DECLARATION.lastIndex = 0;
    for (let m = DECLARATION.exec(own); m !== null; m = DECLARATION.exec(own)) tokens.set(m[1] ?? '', (m[2] ?? '').trim());
  };
  for (const file of files) visit(file);
  return { tokens, read };
}

/** Every custom property the token CSS sets, following local imports. A later file wins over an earlier one. */
export function readTokens(files: readonly string[]): Map<string, string> {
  return readTokenFiles(files).tokens;
}

/** Colours typed in, most used first, as `[value, findings]`. */
export function typedColours(file: FindingsFile): [string, number][] {
  const count = new Map<string, number>();
  for (const finding of file.findings) {
    if (finding.kind !== 'typed-in-colour') continue;
    const colour = colourOf(finding);
    if (colour !== undefined) count.set(colour, (count.get(colour) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/**
 * A draft brand: the project's own token settings, as they are, then the colours typed in with no name, commented out.
 * Which settings the brand must set is the check's business, so what is missing comes back as its refusals.
 */
export function draftBrand(tokens: ReadonlyMap<string, string>, typed: readonly [string, number][], from: readonly string[], base: string): string {
  const lines = ['/* Draft brand from a scan. The check says which settings are still missing. */', ''];
  if (from.length > 0) lines.push(`/* Settings read from ${from.map(f => relative(base, f)).join(', ')}. */`);
  for (const [name, value] of tokens) lines.push(`${name}: ${value};`);
  if (typed.length > 0) {
    lines.push('', '/* Colours typed in with no name. Name each one for what it is for, then use it above. */');
    typed.forEach(([value, n], i) => lines.push(`/* --palette-draft-${i + 1}: ${value}; ${n} finding${n === 1 ? '' : 's'} */`));
  }
  return `${lines.join('\n')}\n`;
}
