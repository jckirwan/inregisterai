import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { colourOf } from './draft.ts';
import type { FindingsFile } from './findings.ts';

const DECLARATION = /(--[\w-]+)\s*:\s*([^;{}]+);/g;

/** Every custom property the token CSS sets. A later file wins over an earlier one. */
export function readTokens(files: readonly string[]): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const file of files) {
    const text = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    DECLARATION.lastIndex = 0;
    for (let m = DECLARATION.exec(text); m !== null; m = DECLARATION.exec(text)) tokens.set(m[1] ?? '', (m[2] ?? '').trim());
  }
  return tokens;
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
