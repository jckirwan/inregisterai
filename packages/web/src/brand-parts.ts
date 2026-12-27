/**
 * Following the brands' stylesheet in parts (record 0135), so a change to one brand does not send every brand. The
 * follower holds each part by its hash, asks only for those that differ from the newest `brands:index`, and hands the
 * sheet over only when every part matches it, so half of a change is never shown. A registry with no index is followed by
 * the whole `brands` key, which the caller's `onMissing` asks for.
 */
import { BRAND_PART_PREFIX, BRANDS_INDEX_KEY } from '@inregister/definition/pieces';
import type { Following, RegistryState } from './follow.ts';

/** The most parts asked for at once. */
const AT_A_TIME = 16;

export interface BrandParts {
  /** Takes the index or one part. False for any other key, which is the caller's. */
  take(state: RegistryState): boolean;
  /** The registry has no such key. False for a key that is not a part's or the index's. */
  missing(key: string): boolean;
  /** Asks for the parts still needed, as far as there is room. */
  more(): void;
  /** Lets go of the parts asked for, so their places are free. `more` asks again. */
  release(): void;
  /** How many part keys are followed now. */
  readonly pending: number;
  /** Lets go of everything, the index with it, and forgets what is held. */
  stop(): void;
}

export interface BrandPartsOptions {
  /** The connection the parts are followed on. */
  readonly following: () => Following;
  /** The whole sheet, each time it has changed. */
  readonly onSheet: (css: string, version: number) => void;
  /** The registry has no index: the whole sheet is to be followed instead. */
  readonly onNoIndex: () => void;
  /** How many more keys the connection has room for. */
  readonly room?: () => number;
}

export function brandParts(options: BrandPartsOptions): BrandParts {
  const held = new Map<string, { readonly hash: string; readonly value: string }>();
  const pending = new Set<string>();
  /** Parts the registry said are not there, until the next index. */
  const gone = new Set<string>();
  let index: readonly (readonly [string, string])[] | undefined;
  let version = 0;
  let handed: string | undefined;
  /** The newest index's sheet has been handed over, so there is nothing to work out again. */
  let settled = false;

  const letGo = (names: readonly string[]): void => {
    for (const name of names) pending.delete(name);
    if (names.length > 0) options.following().unsubscribe(names.map(name => `${BRAND_PART_PREFIX}${name}`));
  };

  const more = (): void => {
    if (index === undefined || settled) return;
    const missing = index.filter(([name, hash]) => held.get(name)?.hash !== hash).map(([name]) => name);
    if (missing.length === 0) {
      settled = true;
      const sheet = index.map(([name]) => held.get(name)!.value).join('\n');
      if (sheet === handed) return;
      handed = sheet;
      options.onSheet(sheet, version);
      return;
    }
    const room = Math.max(0, Math.min(AT_A_TIME - pending.size, options.room?.() ?? AT_A_TIME));
    const ask = missing.filter(name => !pending.has(name) && !gone.has(name)).slice(0, room);
    for (const name of ask) pending.add(name);
    if (ask.length > 0) options.following().subscribe(ask.map(name => `${BRAND_PART_PREFIX}${name}`));
  };

  const read = (text: string): Record<string, unknown> | undefined => {
    try {
      const value = JSON.parse(text) as unknown;
      return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : undefined;
    } catch {
      return undefined;
    }
  };

  return {
    take({ key, value, version: at }) {
      if (key === BRANDS_INDEX_KEY) {
        const parts = read(value)?.['parts'];
        if (!Array.isArray(parts)) return true;
        index = parts as [string, string][];
        version = at;
        settled = false;
        gone.clear();
        const listed = new Map(index);
        for (const name of [...held.keys()]) if (!listed.has(name)) held.delete(name);
        letGo([...pending].filter(name => !listed.has(name) || held.get(name)?.hash === listed.get(name)));
        more();
        return true;
      }
      if (!key.startsWith(BRAND_PART_PREFIX)) return false;
      const name = key.slice(BRAND_PART_PREFIX.length);
      const part = read(value);
      if (part === undefined || typeof part['hash'] !== 'string' || typeof part['value'] !== 'string') return true;
      // One out of step with the index is held, never shown. Its key stays followed until the two agree.
      held.set(name, { hash: part['hash'], value: part['value'] });
      if (index?.some(([listed, hash]) => listed === name && hash === part['hash']) !== true) return true;
      if (pending.has(name)) letGo([name]);
      more();
      return true;
    },
    missing(key) {
      if (key === BRANDS_INDEX_KEY) {
        this.stop();
        options.onNoIndex();
        return true;
      }
      if (!key.startsWith(BRAND_PART_PREFIX)) return false;
      const name = key.slice(BRAND_PART_PREFIX.length);
      gone.add(name);
      letGo([name]);
      more();
      return true;
    },
    more,
    release: () => letGo([...pending]),
    get pending() {
      return pending.size;
    },
    stop() {
      letGo([...pending]);
      options.following().unsubscribe([BRANDS_INDEX_KEY]);
      held.clear();
      index = undefined;
      handed = undefined;
      settled = false;
    },
  };
}
