import type { OptionalSetting, Tokens } from './types.ts';

/**
 * A brand with every optional setting: its own value where it writes one, or else the shared file's, or else the
 * product's default (#375). The shared value is copied into the brand, so a `var(...)` in it is read in that brand.
 * `filled` names the settings the brand does not write, so a change to the shared file can fill them again.
 */
export function fillOptional(written: Tokens, shared: Tokens, optional: Readonly<Record<string, OptionalSetting>>): { tokens: Record<string, string>; filled: string[] } {
  const given = Object.entries(optional).map(([name, setting]) => [name, Object.hasOwn(shared, name) ? (shared[name] as string) : setting.default] as const);
  return { tokens: { ...Object.fromEntries(given), ...written }, filled: given.map(([name]) => name).filter(name => !Object.hasOwn(written, name)) };
}

/** A brand as its file writes it: without the settings that were filled in. */
export function writtenSettings(tokens: Tokens, filled: readonly string[] | undefined): Tokens {
  if (filled === undefined) return tokens;
  const out = new Set(filled);
  return Object.fromEntries(Object.entries(tokens).filter(([name]) => !out.has(name)));
}
