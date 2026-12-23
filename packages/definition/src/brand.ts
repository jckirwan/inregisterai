import { ownValue } from './own.ts';
import type { Tokens } from './types.ts';

/** A brand file holds only settings, with no selectors: `--name: value;` one after another. */
export function parseTokens(css: string): { tokens: Record<string, string>; problems: string[] } {
  const tokens: Record<string, string> = {};
  const problems: string[] = [];
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  if (/[{}]/.test(withoutComments)) {
    problems.push('a brand file may hold only settings, but this one has a selector or a block in it');
  }
  for (const match of withoutComments.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    const name = match[1] as string;
    if (Object.hasOwn(tokens, name)) problems.push(`${name} is set twice`);
    tokens[name] = (match[2] as string).trim();
  }
  return { tokens, problems };
}

/** The names of other settings that a value points at. */
export function referencesIn(value: string): string[] {
  return [...value.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)].map(match => match[1] as string);
}

/** Works out a setting's final value, following `var(--other)` through the brand and the shared settings. */
export function resolveToken(name: string, brand: Tokens, shared: Tokens, seen: readonly string[] = []): string | undefined {
  if (seen.includes(name)) return undefined;
  const raw = ownValue(brand, name) ?? ownValue(shared, name);
  if (raw === undefined) return undefined;
  let failed = false;
  const resolved = raw.replace(/var\(\s*(--[\w-]+)\s*\)/g, (_whole: string, inner: string) => {
    const value = resolveToken(inner, brand, shared, [...seen, name]);
    if (value === undefined) failed = true;
    return value ?? '';
  });
  return failed ? undefined : resolved;
}
