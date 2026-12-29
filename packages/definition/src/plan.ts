import { ownValue } from './own.ts';
/**
 * What the registry knows about state before anything loads. This file has no imports, so a browser can use it.
 * `planOf` (in owners.ts) works the plan out from a definition; a site reads it from the bundle.
 */

export interface Plan {
  readonly owners: Readonly<Record<string, { provides: string[]; slices: string[]; hasCode: boolean; wait: number }>>;
  /** Every name provided, to its owner. When two owners give one name, the first keeps it (the check refuses this). */
  readonly names: Readonly<Record<string, string>>;
  readonly always: readonly string[];
  /** For each page, the owners its `activates` and `warms` names belong to. A name nobody provides is left out. */
  /** `address` lists the slices the page's address holds (0073). Left out when there are none. */
  readonly pages: Readonly<Record<string, { activates: string[]; warms: string[]; address?: string[] }>>;
  /**
   * The registry's own salt for entry hashes, given by `/live` with the plan. Each registry has its own, so a hash seen on
   * one registry says nothing on another, and a list of hashes worked out ahead of time is no use. Not in a plan worked
   * out from the definition alone.
   */
  readonly salt?: string;
}

/** Which owner a name belongs to: the longest of `cart.items.count`, `cart.items`, `cart` that something provides. */
export function ownerOfName(names: Readonly<Record<string, string>>, name: string): string | undefined {
  const parts = name.split('.');
  for (let length = parts.length; length > 0; length -= 1) {
    const joined = parts.slice(0, length).join('.');
    if (Object.hasOwn(names, joined)) return names[joined];
  }
  return undefined;
}

/** The slice a state path starts in: the longest slice name that matches the front of the path. */
export function sliceOfPath(slices: Readonly<Record<string, unknown>>, path: string): { slice: string; rest: string[] } | undefined {
  const parts = path.split('.');
  for (let length = parts.length; length > 0; length -= 1) {
    const name = parts.slice(0, length).join('.');
    if (Object.hasOwn(slices, name)) return { slice: name, rest: parts.slice(length) };
  }
  return undefined;
}

/** The most a value picked out for an entry hash may be, in characters. */
export const MAX_BY_VALUE = 128;

/**
 * The hash that names one entry of a call on `/live`: SHA-256 of the registry's salt, the call name and the `by` fields,
 * sorted by name, as `name=value` lines. The registry and a site work out the same text, so a signal reaches only a site
 * that holds the entry. A field the input does not have is left out. The fields themselves never leave the registry.
 */
export async function entryHash(call: string, by: readonly string[], input: Readonly<Record<string, unknown>> | undefined, salt?: string): Promise<string> {
  const lines = [...by]
    .sort()
    .filter(name => input !== undefined && Object.hasOwn(input, name) && (typeof input[name] === 'string' || typeof input[name] === 'number'))
    .map(name => `${name}=${String(ownValue(input, name))}`);
  const bytes = new TextEncoder().encode([...(salt === undefined ? [] : [`salt=${salt}`]), call, ...lines].join('\n'));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * What a change signal says of the version the data now has, without saying the version: SHA-256 of the registry's salt,
 * the live key the signal is about, and the version, cut to 32 hex characters. A version is a whole number that only grows.
 * The registry works the tag out from what the backend sent, and a site from the answer it holds. The same tag means the
 * site has that version already, so it does not ask again (0148). The registry sends the tag and not the version. That does
 * not hide a version that can be guessed: the salt is public, so someone who holds the entry's key can try counts or times
 * until one fits. A version is not a secret.
 */
export async function versionTag(key: string, version: number, salt?: string): Promise<string> {
  const bytes = new TextEncoder().encode([...(salt === undefined ? [] : [`salt=${salt}`]), key, `version=${String(version)}`].join('\n'));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

/** The value of a `changed:` key: how many signals it has had, and the tag of the greatest version they gave. Before the first signal it is the count alone. */
export const signalValue = (count: number, tag?: string): string => (tag === undefined ? String(count) : `${count}:${tag}`);

/** The tag in the value of a `changed:` key. A value with none is from a registry that is older than versions. */
export const tagOf = (value: string | undefined): string | undefined => /^\d+:([0-9a-f]{32})$/.exec(value ?? '')?.[1];

/** The live key a signal for a call travels on: with a hash, one entry; without, every entry of the call; with `any`, that something did, never which entry. */
export const changedKey = (call: string, hash?: string): string => (hash === undefined ? `changed:${call}` : `changed:${call}:${hash}`);
