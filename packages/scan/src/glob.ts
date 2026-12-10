import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** File patterns with `*` (within one folder), `**` (any number of folders) and `?` (one character). */

/** Writes a pattern the same way whatever it was typed as: forward slashes, no leading `./`. */
export function normalisePattern(pattern: string): string {
  return pattern.split('\\').join('/').replace(/^(?:\.\/)+/, '');
}

export function globToRegExp(pattern: string): RegExp {
  const text = normalisePattern(pattern);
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
    else out += char.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${out}$`);
}

export function matchesAny(path: string, patterns: readonly string[]): boolean {
  const target = normalisePattern(path);
  return patterns.some(pattern => globToRegExp(pattern).test(target));
}

/** Every file under a folder whose path matches a pattern. */
export function filesMatching(pattern: string): string[] {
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
