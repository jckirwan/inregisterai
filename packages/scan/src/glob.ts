import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** File patterns with `*` (within one folder), `**` (any number of folders) and `?` (one character). */

/** Writes a pattern the same way whatever it was typed as: forward slashes, no leading `./`. */
export function normalisePattern(pattern: string): string {
  return pattern.split('\\').join('/').replace(/^(?:\.\/)+/, '');
}

export function globToRegExp(pattern: string): RegExp {
  return new RegExp(`^${toSource(normalisePattern(pattern))}$`);
}

/** Says whether a pattern has wildcards. One without is a file or a folder name. */
export function hasWildcard(pattern: string): boolean {
  return /[*?{]/.test(pattern);
}

function toSource(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (char === '*' && text.charAt(i + 1) === '*') {
      const slashAfter = text.charAt(i + 2) === '/';
      // `**/` may match no folders at all, so `src/**/a.ts` matches `src/a.ts`.
      out += slashAfter ? '(?:.*/)?' : '.*';
      i += slashAfter ? 2 : 1;
    } else if (char === '*') out += '[^/]*';
    else if (char === '?') out += '[^/]';
    else if (char === '{' && text.indexOf('}', i) !== -1) {
      // `{ts,tsx}` is either one.
      const close = text.indexOf('}', i);
      out += `(?:${text.slice(i + 1, close).split(',').map(toSource).join('|')})`;
      i = close;
    } else out += char.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return out;
}

/** A pattern with no wildcards also matches everything under it, so `src/dev` covers `src/dev/a.tsx`. */
export function patternMatches(pattern: string, path: string): boolean {
  const target = normalisePattern(path);
  if (globToRegExp(pattern).test(target)) return true;
  if (hasWildcard(pattern)) return false;
  const folder = normalisePattern(pattern).replace(/\/+$/, '');
  return folder !== '' && target.startsWith(`${folder}/`);
}

export function matchesAny(path: string, patterns: readonly string[]): boolean {
  return patterns.some(pattern => patternMatches(pattern, path));
}

/** Every file a pattern matches. A pattern that names a folder gives every file under it. */
export function filesMatching(pattern: string): string[] {
  const normal = normalisePattern(pattern);
  const wild = normal.search(/[*?{]/);
  const root = wild === -1 ? normal : normal.slice(0, normal.lastIndexOf('/', wild) + 1);
  const matcher = globToRegExp(normal);
  const found: string[] = [];
  const visit = (dir: string): void => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile() && matcher.test(normalisePattern(path))) found.push(path);
    }
  };
  if (wild === -1) {
    if (!existsSync(root)) return [];
    if (!statSync(root).isDirectory()) return [root];
    const all: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
        if (entry.isDirectory()) walk(join(dir, entry.name));
        else if (entry.isFile()) all.push(join(dir, entry.name));
      }
    };
    walk(root);
    return all;
  }
  visit(root);
  return found;
}
