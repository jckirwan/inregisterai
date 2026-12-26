import { ownValue } from './own.ts';
import type { Tokens } from './types.ts';

/**
 * The most letters a brand value may have, written or with every `var()` followed. The longest in the sample is under 100.
 * It is held before a value reaches any pattern, so no value takes long to read.
 */
export const MOST_BRAND_VALUE = 2_000;
/** The most letters a setting's name may have. */
export const MOST_SETTING_NAME = 128;
/** The most `var()` that one value is followed through. */
export const MOST_FOLLOWED = 2_000;
/** The most settings one value may go through, each pointing at the next. */
export const MOST_DEEP = 32;

/** A comment that is never closed is left as it is. */
function withoutComments(css: string): string {
  let out = '';
  let at = 0;
  for (;;) {
    const open = css.indexOf('/*', at);
    const close = open === -1 ? -1 : css.indexOf('*/', open + 2);
    if (close === -1) return out + css.slice(at);
    out += css.slice(at, open);
    at = close + 2;
  }
}

/** A brand file holds only settings, with no selectors: `--name: value;` one after another. */
export function parseTokens(css: string): { tokens: Record<string, string>; problems: string[] } {
  const tokens: Record<string, string> = {};
  const problems: string[] = [];
  const text = withoutComments(css);
  if (/[{}]/.test(text)) {
    problems.push('a brand file may hold only settings, but this one has a selector or a block in it');
  }
  // A name starts only where a run of name letters starts, and a value runs to its `;` or the end, so each letter is read once.
  for (const match of text.matchAll(/(?<![\w-])(--[\w-]+)\s*:([^;]*)(;?)/g)) {
    const name = match[1] as string;
    const value = (match[2] as string).trim();
    if (match[3] === '' || match[2] === '') continue;
    if (name.length > MOST_SETTING_NAME) {
      problems.push(`${name.slice(0, 40)}... is a setting name longer than ${MOST_SETTING_NAME} characters`);
      continue;
    }
    if (value.length > MOST_BRAND_VALUE) {
      problems.push(`${name} is longer than ${MOST_BRAND_VALUE} characters, so it is not read`);
      continue;
    }
    if (Object.hasOwn(tokens, name)) problems.push(`${name} is set twice`);
    tokens[name] = value;
  }
  return { tokens, problems };
}

/** The names of other settings that a value points at. */
export function referencesIn(value: string): string[] {
  return [...value.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)].map(match => match[1] as string);
}

/** A value with `var()` followed: `undefined` when it leads nowhere, `null` when it grows past what a value may be, or goes through too many settings. */
function follow(name: string, brand: Tokens, shared: Tokens, seen: readonly string[], left: { count: number }): string | undefined | null {
  if (seen.includes(name)) return undefined;
  if (seen.length > MOST_DEEP) return null;
  const raw = ownValue(brand, name) ?? ownValue(shared, name);
  if (raw === undefined) return undefined;
  if (raw.length > MOST_BRAND_VALUE) return null;
  let failed: undefined | null | false = false;
  let length = raw.length;
  const resolved = raw.replace(/var\(\s*(--[\w-]+)\s*\)/g, (whole: string, inner: string) => {
    if (failed !== false) return '';
    left.count -= 1;
    const value = left.count < 0 ? null : follow(inner, brand, shared, [...seen, name], left);
    if (typeof value !== 'string') {
      failed = value;
      return '';
    }
    length += value.length - whole.length;
    if (length > MOST_BRAND_VALUE) {
      failed = null;
      return '';
    }
    return value;
  });
  return failed === false ? resolved : failed;
}

/** Works out a setting's final value, following `var(--other)` through the brand and the shared settings. */
export function resolveToken(name: string, brand: Tokens, shared: Tokens, seen: readonly string[] = []): string | undefined {
  return follow(name, brand, shared, seen, { count: MOST_FOLLOWED }) ?? undefined;
}

/** Whether a setting, with `var()` followed, grows past what a value may be or goes through too many settings. */
export function followsTooFar(name: string, brand: Tokens, shared: Tokens): boolean {
  return follow(name, brand, shared, [], { count: MOST_FOLLOWED }) === null;
}
