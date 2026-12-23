import { ownValue } from '../own.ts';
import type { Call } from '@inregister/definition';
import { validate } from '@inregister/definition/schema';
import { changedKey, entryHash } from '@inregister/definition/plan';

/**
 * The one cache of backend answers, in the core, keyed by the call's name and its input ([0023](../../../../docs/decisions/0023-state-pieces-tiers-file-and-one-api-cache.md)).
 *
 * UI state drives the input of a query and never holds the answer: this cache is the single source of truth for what the
 * backend said. An adapter such as React reads it; nothing here knows a framework.
 *
 * Each fetch has a signal, so a request nobody can use is stopped: past the call's `wait`, when a visitor changes, and
 * when the cache lets the entry go. A listener leaving stops nothing, since the answer is shared.
 */

/** What is known of one query. A new object only when something changed, so an adapter can compare it with `Object.is`. */
export interface QuerySnapshot {
  readonly status: 'pending' | 'ready' | 'failed';
  /** The last good answer. Kept while the entry is old or being fetched again, and when a later fetch failed. */
  readonly value?: unknown;
  /** Why the last fetch failed. */
  readonly error?: string;
  /** When the value arrived, in milliseconds. */
  readonly at?: number;
  /** True when the value is old: past its `fresh` time, or marked old by an action or the backend. It is still shown. */
  readonly stale: boolean;
  /** True while a fetch is on its way. */
  readonly fetching: boolean;
  /**
   * After a failed fetch: when, in milliseconds, it will be tried again. Until then nobody's ask fetches it, however many
   * subscribe. It is tried again by itself at that time while someone is listening, or at the next ask after it.
   */
  readonly retryAt?: number;
  /** How many fetches in a row have failed. Each one doubles the wait before the next, up to the most. */
  readonly failures?: number;
}

export interface QueryHandle {
  get(): QuerySnapshot;
  /** Hear changes. The first listener starts the fetch, or a fetch again when the value is old, unless a failure is waiting out its back-off. */
  subscribe(listener: () => void): () => void;
  /** Fetch again now. After a failure it waits until `retryAt`, like every other ask. */
  refetch(): void;
}

/** What the cache needs of the client. */
export interface CacheClient {
  call(name: string, input?: unknown, init?: { signal?: AbortSignal }): Promise<unknown>;
}

export interface CacheOptions {
  readonly calls: () => Readonly<Record<string, Call>>;
  readonly client: CacheClient | undefined;
  readonly now?: () => number;
  /** How long an entry with no listener is kept, in milliseconds. Default five minutes. */
  readonly keepIdle?: number;
  readonly warn?: (message: string) => void;
  /**
   * Follows a live key: `onSignal` runs each time the key's value changes after the first value. Returns the way to stop.
   * Given, the cache follows the keys of calls that declare `changes`, so the backend can mark entries old.
   */
  readonly follow?: (key: string, onSignal: () => void) => () => void;
  /** The registry's salt for entry hashes, from the plan `/live` gives. Read each time an entry starts following. */
  readonly salt?: () => string | undefined;
  /** May this call be made, and its answer kept, now? Asked before each fetch and again when the answer comes (0060). */
  readonly mayHold?: (call: string) => boolean;
  /** How long a failed call waits before it is asked again, in milliseconds: the first wait, doubled each failure up to the most. Default 1 second to 1 minute. */
  readonly backoff?: { readonly first: number; readonly most: number };
}

export interface Cache {
  query(call: string, input?: unknown): QueryHandle;
  /** The answer, from the cache when it is new enough, fetched once when it is not. An old one is returned and fetched again in the background. */
  read(call: string, input?: unknown): Promise<unknown>;
  /** Keeps an answer that was fetched elsewhere, such as by the server that drew the page. False when it does not fit the call. */
  prime(call: string, input: unknown, value: unknown): boolean;
  /**
   * Marks every entry of these calls old, and fetches again those someone is listening to. This is what a person's action
   * asks for, so a failed entry is tried again at once and not after its wait.
   */
  invalidate(calls: readonly string[], where?: Readonly<Record<string, unknown>>): void;
  /**
   * Forgets every answer of these calls, at once (0060: sign-out). No value is kept, an answer still on its way is thrown
   * away when it comes, and nothing is fetched again until someone asks. With `asked`, a visitor has left or changed:
   * every answer asked with any input goes as well, whoever asked, since the input may have held their value (0092).
   * One of those that someone is still listening to is asked again once the state has settled.
   */
  forget(calls: readonly string[], asked?: boolean): void;
  /** After a connection was lost: marks every entry of every call that declares `changes` old, because a signal may have been missed. */
  catchUp(): void;
  /** The registry's salt changed (it started again): every entry follows its key again under the new salt. A reconnect's `catchUp` covers any signal missed meanwhile. */
  rewatch(): void;
  /** How many fetches have been started. For tests and reports. */
  fetches(): number;
  close(): void;
}

/** The default time, in seconds, an answer counts as new. */
export const DEFAULT_FRESH = 30;
/** The default most a call may take, in milliseconds. */
export const DEFAULT_CALL_WAIT = 10_000;
const FIVE_MINUTES = 5 * 60_000;
/** The first wait after a failed call, and the most it grows to, in milliseconds. */
export const DEFAULT_BACKOFF = { first: 1000, most: 60_000 } as const;
/** How many entries of one call are followed each by its own key. Past this, the call's `any` key stands for all of them. */
export const FOLLOW_SHARE = 16;

/** The same text for the same input, whatever order its fields were written in. */
export function stableText(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableText).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    return `{${Object.keys(value)
      .sort()
      .map(key => `${JSON.stringify(key)}:${stableText(ownValue(value as Record<string, unknown>, key))}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

interface Entry {
  readonly call: string;
  readonly input: unknown;
  snapshot: QuerySnapshot;
  readonly listeners: Set<() => void>;
  inflight: Promise<void> | undefined;
  /** Stops the request of the fetch that is on its way. */
  stop: AbortController | undefined;
  /** An invalidation came while a fetch was on its way: one more fetch follows it. */
  again: boolean;
  dropTimer: ReturnType<typeof setTimeout> | undefined;
  /** Stops following this entry's live key, once one is followed. */
  unwatch: (() => void) | undefined;
  /** Tries a failed entry again when its back-off is over, while someone listens. */
  retryTimer: ReturnType<typeof setTimeout> | undefined;
  /** Goes up each time the entry is forgotten, so an answer to an older fetch is not kept. */
  turn: number;
}

interface Group {
  entries: number;
  readonly stops: (() => void)[];
  any: (() => void) | undefined;
}

export function createCache(options: CacheOptions): Cache {
  const now = options.now ?? Date.now;
  const keepIdle = options.keepIdle ?? FIVE_MINUTES;
  const backoff = options.backoff ?? DEFAULT_BACKOFF;
  const warn = options.warn ?? ((message: string): void => console.warn(`InRegisterAi: ${message}`));
  const entries = new Map<string, Entry>();
  let started = 0;
  let closed = false;
  const groups = new Map<string, Group>();

  const keyOf = (call: string, input: unknown): string => `${call}\u0000${stableText(input ?? null)}`;
  const callOf = (name: string): Call | undefined => (Object.hasOwn(options.calls(), name) ? options.calls()[name] : undefined);
  const freshMs = (call: string): number => (callOf(call)?.fresh ?? DEFAULT_FRESH) * 1000;

  const publish = (entry: Entry, next: Partial<QuerySnapshot>): void => {
    const before = entry.snapshot;
    const merged = { ...before, ...next } as QuerySnapshot;
    const same = (Object.keys(merged) as (keyof QuerySnapshot)[]).every(key => Object.is(merged[key], before[key]));
    if (same) return;
    entry.snapshot = merged;
    for (const listener of [...entry.listeners]) listener();
  };

  const scheduleDrop = (key: string, entry: Entry): void => {
    if (entry.dropTimer !== undefined) clearTimeout(entry.dropTimer);
    if (entry.listeners.size > 0) return;
    entry.dropTimer = setTimeout(() => {
      if (entry.listeners.size === 0 && entry.inflight === undefined) drop(key, entry);
    }, keepIdle);
    // A timer that only keeps a cache tidy must not keep a program running.
    (entry.dropTimer as { unref?: () => void }).unref?.();
  };

  /** Marks one entry old, and fetches it again when someone is listening. */
  const markOld = (entry: Entry): void => {
    publish(entry, { stale: true });
    if (entry.inflight !== undefined) entry.again = true;
    else if (entry.listeners.size > 0) void fetchEntry(entry);
  };

  const markCall = (call: string): void => {
    for (const entry of entries.values()) if (entry.call === call) markOld(entry);
  };

  /** Follows the live keys that tell this entry its data changed. Only for a call that declares `changes`. */
  const watch = (entry: Entry): void => {
    const follow = options.follow;
    const by = callOf(entry.call)?.changes?.by;
    if (follow === undefined || by === undefined) return;
    let group = groups.get(entry.call);
    if (group === undefined) {
      group = { entries: 0, stops: [follow(changedKey(entry.call), () => markCall(entry.call))], any: undefined };
      groups.set(entry.call, group);
    }
    const mine = group;
    mine.entries += 1;
    let stopped = false;
    let stopHash: (() => void) | undefined;
    if (mine.entries > FOLLOW_SHARE) mine.any ??= follow(changedKey(entry.call, 'any'), () => markCall(entry.call));
    else {
      void entryHash(entry.call, by, entry.input as Record<string, unknown> | undefined, options.salt?.()).then(hash => {
        if (!stopped) stopHash = follow(changedKey(entry.call, hash), () => markOld(entry));
      });
    }
    entry.unwatch = () => {
      stopped = true;
      stopHash?.();
      mine.entries -= 1;
      if (mine.entries <= FOLLOW_SHARE && mine.any !== undefined) {
        mine.any();
        mine.any = undefined;
      }
      if (mine.entries === 0) {
        for (const stop of mine.stops) stop();
        groups.delete(entry.call);
      }
    };
  };

  /** Stops the request on its way. Only after the entry's `turn` has moved on, so its rejection is not taken for a failure. */
  const abort = (entry: Entry): void => {
    entry.stop?.abort();
    entry.stop = undefined;
  };

  const drop = (key: string, entry: Entry): void => {
    if (entry.retryTimer !== undefined) clearTimeout(entry.retryTimer);
    entry.unwatch?.();
    entry.unwatch = undefined;
    entries.delete(key);
    // A handle may still hold it. It has no answer from here on: what forgets later would not find it (0092).
    entry.turn += 1;
    abort(entry);
    entry.snapshot = { status: 'pending', stale: false, fetching: false };
  };

  const entryFor = (call: string, input: unknown): Entry => {
    const key = keyOf(call, input);
    let entry = entries.get(key);
    if (entry === undefined) {
      entry = { call, input, snapshot: { status: 'pending', stale: false, fetching: false }, listeners: new Set(), inflight: undefined, stop: undefined, again: false, dropTimer: undefined, unwatch: undefined, retryTimer: undefined, turn: 0 };
      entries.set(key, entry);
      watch(entry);
      scheduleDrop(key, entry);
    }
    return entry;
  };

  const isOld = (entry: Entry): boolean => entry.snapshot.stale || (entry.snapshot.at !== undefined && now() - entry.snapshot.at > freshMs(entry.call));

  /** Is a failed entry still waiting out its back-off? */
  const waiting = (entry: Entry): boolean => entry.snapshot.retryAt !== undefined && now() < entry.snapshot.retryAt;

  /** Tries the entry again when its back-off is over, if someone is still listening then. One timer per entry. */
  const scheduleRetry = (entry: Entry): void => {
    if (entry.retryTimer !== undefined || entry.listeners.size === 0 || closed || entry.snapshot.retryAt === undefined) return;
    entry.retryTimer = setTimeout(() => {
      entry.retryTimer = undefined;
      if (entry.listeners.size > 0 && !closed) void fetchEntry(entry);
    }, Math.max(0, entry.snapshot.retryAt - now()));
    (entry.retryTimer as { unref?: () => void }).unref?.();
  };

  /** A failed fetch: the reason, and when it may be asked again. Each failure in a row doubles the wait, up to the most. */
  const fail = (entry: Entry, error: string): void => {
    const failures = (entry.snapshot.failures ?? 0) + 1;
    const wait = Math.min(backoff.most, backoff.first * 2 ** (failures - 1));
    publish(entry, { status: 'failed', error, fetching: false, failures, retryAt: now() + wait });
    scheduleRetry(entry);
  };

  /** Starts one fetch for an entry. Two askers share it. A change that comes while it runs gives one more after it, never more. A failure waits out its back-off first. */
  const fetchEntry = (entry: Entry): Promise<void> => {
    if (entry.inflight !== undefined) return entry.inflight;
    if (waiting(entry)) {
      scheduleRetry(entry);
      return Promise.resolve();
    }
    const call = callOf(entry.call);
    const client = options.client;
    if (call === undefined || client === undefined || closed) {
      fail(entry, call === undefined ? `There is no call named "${entry.call}".` : 'There is no client to make the call.');
      return Promise.resolve();
    }
    // A visitor's call while no one is signed in is not made. It is fetched when someone signs in.
    if (options.mayHold?.(entry.call) === false) return Promise.resolve();
    started += 1;
    publish(entry, { fetching: true });
    const turn = entry.turn;
    const stop = new AbortController();
    entry.stop = stop;
    const work = (async (): Promise<void> => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const limit = new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            const late = new Error(`The call "${entry.call}" took longer than ${call.wait ?? DEFAULT_CALL_WAIT} milliseconds.`);
            reject(late);
            stop.abort(late);
          }, call.wait ?? DEFAULT_CALL_WAIT);
        });
        const value = await Promise.race([client.call(entry.call, entry.input, { signal: stop.signal }), limit]);
        // Forgotten while it was on its way (a sign-out): the answer is not kept.
        if (entry.turn !== turn) return;
        // No one is signed in now: a visitor's answer is not kept.
        if (options.mayHold?.(entry.call) === false) {
          entry.snapshot = { status: 'pending', stale: false, fetching: false };
          return;
        }
        // An answer is checked against what the call says it returns before it is kept, so a backend change never reaches a block silently.
        const issues = validate(value, call.returns, entry.call);
        if (issues.length > 0) {
          const error = `The answer of "${entry.call}" does not fit what the call returns: ${issues.slice(0, 3).join('; ')}.`;
          warn(error);
          fail(entry, error);
        } else {
          entry.snapshot = { status: 'ready', value, at: now(), stale: false, fetching: false };
          for (const listener of [...entry.listeners]) listener();
        }
      } catch (problem) {
        if (entry.turn === turn) fail(entry, problem instanceof Error ? problem.message : String(problem));
      } finally {
        if (timer !== undefined) clearTimeout(timer);
        // A forgotten entry may already have a newer fetch on its way, which this one must not unset.
        if (entry.turn === turn) entry.inflight = undefined;
      }
      if (entry.turn !== turn) return;
      if (entry.again && !closed) {
        entry.again = false;
        // One more fetch, for those still listening. The rest fetch on their next ask.
        if (entry.listeners.size > 0) await fetchEntry(entry);
      }
    })();
    entry.inflight = work;
    return work;
  };

  return {
    query(call, input) {
      let held = entryFor(call, input);
      const key = keyOf(call, input);
      // One entry answers a question at a time. A handle kept after its entry was let go goes by the one there now.
      const current = (): Entry => (held = entries.get(key) ?? held);
      return {
        get: () => current().snapshot,
        subscribe(listener) {
          const entry = current();
          if (!entries.has(key)) {
            entries.set(key, entry);
            watch(entry);
          }
          entry.listeners.add(listener);
          if (entry.dropTimer !== undefined) clearTimeout(entry.dropTimer);
          // A failed entry is not asked again by each new listener: it waits out its back-off, then is tried once for all of them.
          if (entry.snapshot.status !== 'ready' || isOld(entry)) void fetchEntry(entry);
          return () => {
            entry.listeners.delete(listener);
            if (entry.listeners.size === 0 && entry.retryTimer !== undefined) {
              clearTimeout(entry.retryTimer);
              entry.retryTimer = undefined;
            }
            scheduleDrop(key, entry);
          };
        },
        refetch: () => void fetchEntry((held = entryFor(call, input))),
      };
    },
    async read(call, input) {
      const entry = entryFor(call, input);
      if (entry.snapshot.status === 'ready') {
        // New: as it is. Old: still given, and fetched again in the background for the next ask.
        if (isOld(entry)) void fetchEntry(entry);
        return entry.snapshot.value;
      }
      await fetchEntry(entry);
      const after: QuerySnapshot = entry.snapshot;
      if (after.status === 'ready') return after.value;
      throw new Error(after.error ?? `The call "${call}" failed.`);
    },
    invalidate(calls, where) {
      for (const [, entry] of entries) {
        if (!calls.includes(entry.call)) continue;
        if (where !== undefined && !Object.entries(where).every(([field, wanted]) => ownValue(entry.input as Record<string, unknown> | undefined, field) === wanted)) continue;
        if (entry.retryTimer !== undefined) clearTimeout(entry.retryTimer);
        entry.retryTimer = undefined;
        if (entry.snapshot.retryAt !== undefined) {
          const { retryAt: _wait, ...rest } = entry.snapshot;
          entry.snapshot = rest;
        }
        markOld(entry);
      }
    },
    prime(call, input, value) {
      const known = callOf(call);
      if (known === undefined || options.mayHold?.(call) === false || validate(value, known.returns, call).length > 0) return false;
      const entry = entryFor(call, input);
      entry.snapshot = { status: 'ready', value, at: now(), stale: false, fetching: false };
      for (const listener of [...entry.listeners]) listener();
      return true;
    },
    forget(calls, asked = false) {
      for (const [key, entry] of [...entries]) {
        const listed = calls.includes(entry.call);
        if (!listed && !(asked && entry.input !== undefined && entry.input !== null)) continue;
        entry.turn += 1;
        abort(entry);
        entry.again = false;
        entry.inflight = undefined;
        if (entry.retryTimer !== undefined) clearTimeout(entry.retryTimer);
        entry.retryTimer = undefined;
        entry.snapshot = { status: 'pending', stale: false, fetching: false };
        for (const listener of [...entry.listeners]) listener();
        if (entry.listeners.size === 0) {
          if (entry.dropTimer !== undefined) clearTimeout(entry.dropTimer);
          drop(key, entry);
        } else if (!listed) {
          // Asked again only if someone still listens once the page has taken the new state in: by then a question that
          // held the visitor's value has been let go.
          setTimeout(() => {
            if (!closed && entries.get(key) === entry && entry.listeners.size > 0 && entry.snapshot.status === 'pending') void fetchEntry(entry);
          }, 0);
        }
      }
    },
    catchUp() {
      for (const entry of entries.values()) if (callOf(entry.call)?.changes !== undefined) markOld(entry);
    },
    rewatch() {
      for (const entry of entries.values()) {
        if (entry.unwatch === undefined) continue;
        entry.unwatch();
        entry.unwatch = undefined;
        watch(entry);
      }
    },
    fetches: () => started,
    close() {
      closed = true;
      for (const entry of entries.values()) {
        if (entry.dropTimer !== undefined) clearTimeout(entry.dropTimer);
        if (entry.retryTimer !== undefined) clearTimeout(entry.retryTimer);
        entry.unwatch?.();
        entry.turn += 1;
        abort(entry);
        entry.snapshot = { ...entry.snapshot, fetching: false };
      }
      entries.clear();
    },
  };
}
