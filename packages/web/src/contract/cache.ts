import { ownValue } from '../own.ts';
import type { Call } from '@inregister/definition';
import { validate } from '@inregister/definition/schema';
import { changedKey, entryHash, MAX_VERSION, tagOf, versionTag } from '@inregister/definition/plan';
import type { LiveCall } from './live.ts';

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
  /** How long a stream stays open once no one listens, in milliseconds. Default `LIVE_LINGER`. */
  readonly linger?: number;
  readonly warn?: (message: string) => void;
  /**
   * Follows a live key: `onSignal` runs each time the key's value changes after the first value, and is given that value.
   * Returns the way to stop. With no value given, a signal always asks, since it may be about any version (0148).
   * Given, the cache follows the keys of calls that declare `changes`, so the backend can mark entries old.
   */
  readonly follow?: (key: string, onSignal: (value?: string) => void) => () => void;
  /** The site's streams, by call name (0098). An entry's is open while someone listens to it, and for `linger` after. */
  readonly live?: Readonly<Record<string, LiveCall>>;
  /** The registry's salt for entry hashes, from the plan `/live` gives. Read each time an entry starts following. */
  readonly salt?: () => string | undefined;
  /** May this call be made, and its answer kept, now? Asked before each fetch and again when the answer comes (0060). */
  readonly mayHold?: (call: string) => boolean;
  /** Why a call is not made at all, or undefined. An entry for one says so, and is not asked again. */
  readonly closed?: (call: string) => string | undefined;
  /** How long a failed call waits before it is asked again, in milliseconds: the first wait, doubled each failure up to the most. Default 1 second to 1 minute. */
  readonly backoff?: { readonly first: number; readonly most: number };
}

/** A call and what it is asked with. */
export interface Question {
  readonly call: string;
  readonly input?: unknown;
}

/** The version an action's change made, from the answer to its call (0148). */
export interface Made {
  readonly version: string;
  /** What `fetches()` said as the write was sent. An answer asked for before it is not from this change, whatever version it has. */
  readonly sent: number;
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
   *
   * A request on its way may have been read before the change, so one more follows it, never beside it (0148). Whoever
   * knows when the change was gives `since`, what `fetches()` said then: a request begun after it has the change already.
   * `but` is a question just answered by `ask`, which is as new as it can be, and is left as it is. `made` is the version
   * the change made: an entry that has it already, in an answer asked for after the write was sent, is left as it is too.
   */
  invalidate(calls: readonly string[], where?: Readonly<Record<string, unknown>>, since?: number, but?: Question, made?: Made): void;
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
  /**
   * The answer to a question a person's action asks: never one held from before, and never one from before the call was
   * marked old. It joins the request on its way, or begins one that others join, and the answer is kept for all (0148).
   * Only for a call that reads. `signal` ends the wait, and the request too when nobody else wants it.
   */
  ask(call: string, input?: unknown, signal?: AbortSignal): Promise<unknown>;
  /** How many fetches have been started. For tests and reports. */
  fetches(): number;
  close(): void;
}

/** The default time, in seconds, an answer counts as new. */
export const DEFAULT_FRESH = 30;
/** The default most a call may take, in milliseconds. */
export const DEFAULT_CALL_WAIT = 10_000;
const FIVE_MINUTES = 5 * 60_000;
/**
 * How long a stream stays open after its last listener leaves, in milliseconds (0148). A part that is taken out and put
 * back at once, as a framework does while developing, finds it still open.
 */
export const LIVE_LINGER = 250;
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

/** The input as it is sent: a field that is not set is not there. */
function sent(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sent);
  if (typeof value !== 'object' || value === null || !isPlain(value)) return value;
  return Object.fromEntries(Object.entries(value).flatMap(([name, inner]) => (inner === undefined ? [] : [[name, sent(inner)]])));
}

/** The words of a question. No input, an empty one and one with no field set are sent alike, so they are one question (0148). */
function questionOf(input: unknown): string {
  const text = stableText(sent(input ?? null));
  return text === '{}' ? 'null' : text;
}

/** The same answer: the same plain data, whatever order its fields came in. */
function sameAnswer(one: unknown, two: unknown): boolean {
  if (Object.is(one, two)) return true;
  if (typeof one !== 'object' || typeof two !== 'object' || one === null || two === null || Array.isArray(one) !== Array.isArray(two)) return false;
  // Anything but plain data, such as a date a client made, is not looked into, so it counts as new.
  if (!isPlain(one) || !isPlain(two)) return false;
  const names = Object.keys(one);
  return names.length === Object.keys(two).length && names.every(name => Object.hasOwn(two, name) && sameAnswer((one as Record<string, unknown>)[name], (two as Record<string, unknown>)[name]));
}
const isPlain = (value: object): boolean => Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null;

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
  /** Something said the data changed, and no answer asked for since has come. What a stream sends may be from before it. */
  owed: boolean;
  /** Signals and actions that gave a version not yet compared with the answer. Any other mark puts an end to them, since it asks. */
  heard: Heard | undefined;
  dropTimer: ReturnType<typeof setTimeout> | undefined;
  /** Stops following this entry's live key, once one is followed. */
  unwatch: (() => void) | undefined;
  /** Ends this entry's stream, while one is open. */
  endLive: (() => void) | undefined;
  /** Ends the stream when no one has come back to it. */
  lingerTimer: ReturnType<typeof setTimeout> | undefined;
  /** How many wait for the answer without listening: reads and actions. */
  waiters: number;
  /** What the last failed fetch threw. */
  problem: unknown;
  /** Tries a failed entry again when its back-off is over, while someone listens. */
  retryTimer: ReturnType<typeof setTimeout> | undefined;
  /** Which fetch, counted over the whole cache, was the last begun for this entry. */
  began: number;
  /** It has no live key of its own, and hears of changes on its call's `any` key (`FOLLOW_SHARE`). */
  past: boolean;
  /** Goes up each time the entry is forgotten, so an answer to an older fetch is not kept. */
  turn: number;
}

/** Changes that named a version, waiting to be compared with the answer the entry holds (0148). */
interface Heard {
  /** Signals on the entry's own key: the key, the salt it was made with, and every tag heard. Two that differ do not say which is the later one. */
  signals: { readonly key: string; readonly salt: string; readonly tags: Set<string> } | undefined;
  /** The versions actions made, as texts. The same holds for two that differ. */
  readonly made: Set<string>;
  /** Ends when they were compared, or are of no use any more. */
  done: Promise<void>;
}

/**
 * The version an answer says it has, if the registry would take it with a signal. One that is empty, too long, or a number
 * that is not whole or too large to be told from the next one says nothing.
 */
export function versionIn(answer: unknown, field: string | undefined): string | undefined {
  if (field === undefined || typeof answer !== 'object' || answer === null || Array.isArray(answer)) return undefined;
  const version = ownValue(answer as Record<string, unknown>, field);
  if (typeof version === 'string') return version === '' || version.length > MAX_VERSION ? undefined : version;
  // As a text, so 7 and "7" are one version, as they are in a tag.
  return Number.isSafeInteger(version) ? String(version) : undefined;
}

interface Group {
  entries: number;
  /** How many of them are past the share. The `any` key is followed while there is one. */
  past: number;
  readonly stops: (() => void)[];
  any: (() => void) | undefined;
}

export function createCache(options: CacheOptions): Cache {
  const now = options.now ?? Date.now;
  const keepIdle = options.keepIdle ?? FIVE_MINUTES;
  const linger = options.linger ?? LIVE_LINGER;
  const backoff = options.backoff ?? DEFAULT_BACKOFF;
  const warn = options.warn ?? ((message: string): void => console.warn(`InRegisterAi: ${message}`));
  const entries = new Map<string, Entry>();
  let started = 0;
  let closed = false;
  /** A visitor just left: no stream opens and no listener starts a fetch until the page has taken the new state in, so neither is asked with their value. */
  let settling: ReturnType<typeof setTimeout> | undefined;
  const groups = new Map<string, Group>();

  const keyOf = (call: string, input: unknown): string => `${call}\u0000${questionOf(input)}`;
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
    entry.heard = undefined;
    entry.owed = true;
    publish(entry, { stale: true });
    if (entry.inflight !== undefined) entry.again = true;
    else if (entry.listeners.size > 0) void fetchEntry(entry);
  };

  /**
   * Compares the version a signal or an action gave with the answer the entry holds, once no request for it is on its way.
   * The same version, in an answer nothing else marked old, asks nothing. Everything else asks, as a change with no version does.
   */
  const compare = async (entry: Entry, heard: Heard): Promise<void> => {
    for (;;) {
      // A request ends by its call's `wait`, so this never waits for good.
      while (entry.heard === heard && entry.inflight !== undefined) await entry.inflight;
      if (entry.heard !== heard) return;
      const answer = entry.snapshot.value;
      const version = versionIn(answer, callOf(entry.call)?.changes?.version);
      const { signals } = heard;
      const tag = version === undefined || signals === undefined ? undefined : await versionTag(signals.key, version, signals.salt);
      if (entry.heard !== heard) return;
      // Asked or answered while the tag was worked out: that answer is the one to look at.
      if (entry.inflight !== undefined || entry.snapshot.value !== answer) continue;
      const signalled = signals === undefined || (tag !== undefined && signals.tags.size === 1 && signals.tags.has(tag) && options.salt?.() === signals.salt);
      const fits = heard.made.size === 0 || (version !== undefined && heard.made.size === 1 && heard.made.has(version));
      if (signalled && fits && entry.snapshot.status === 'ready' && !entry.owed && !isOld(entry)) entry.heard = undefined;
      else markOld(entry);
      return;
    }
  };

  /** A signal on an entry's own key. One that names a version may be about the answer the entry has, or is being given (0148). */
  const hear = (entry: Entry, key: string, salt: string | undefined, value: string | undefined): void => {
    const tag = tagOf(value);
    if (tag === undefined || salt === undefined || callOf(entry.call)?.changes?.version === undefined) return markOld(entry);
    if (entry.heard?.signals !== undefined) return void entry.heard.signals.tags.add(tag);
    const signals = { key, salt, tags: new Set([tag]) };
    if (entry.heard !== undefined) entry.heard.signals = signals;
    else weigh(entry, { signals, made: new Set(), done: Promise.resolve() });
  };

  /** Starts the comparing of a change that named a version. Others that come meanwhile join it. */
  const weigh = (entry: Entry, heard: Heard): void => {
    entry.heard = heard;
    heard.done = compare(entry, heard).catch(() => {
      if (entry.heard === heard) markOld(entry);
    });
  };

  /**
   * An action's change to an entry. The answer may have it already, when the backend's signal for it came first and had the
   * entry asked. Only an answer asked for after the write was sent can: an older one with that version is about something else.
   */
  const acted = (entry: Entry, made: Made | undefined): void => {
    if (made === undefined || entry.began <= made.sent) return markOld(entry);
    if (entry.heard !== undefined) entry.heard.made.add(made.version);
    else weigh(entry, { signals: undefined, made: new Set([made.version]), done: Promise.resolve() });
  };

  /**
   * A signal for a call. The registry sends each one on the call's `any` key as well, so an entry goes by one or the other,
   * and one change does not ask it twice (0148).
   */
  const markCall = (call: string, past: boolean): void => {
    for (const entry of entries.values()) if (entry.call === call && entry.past === past) markOld(entry);
  };

  /** Follows the live keys that tell this entry its data changed. Only for a call that declares `changes`. */
  const watch = (entry: Entry): void => {
    const follow = options.follow;
    const by = callOf(entry.call)?.changes?.by;
    if (follow === undefined || by === undefined) return;
    let group = groups.get(entry.call);
    if (group === undefined) {
      group = { entries: 0, past: 0, stops: [follow(changedKey(entry.call), () => markCall(entry.call, false))], any: undefined };
      groups.set(entry.call, group);
    }
    const mine = group;
    mine.entries += 1;
    let stopped = false;
    let stopHash: (() => void) | undefined;
    entry.past = mine.entries > FOLLOW_SHARE;
    if (entry.past) {
      mine.past += 1;
      mine.any ??= follow(changedKey(entry.call, 'any'), () => markCall(entry.call, true));
    } else {
      const salt = options.salt?.();
      void entryHash(entry.call, by, entry.input as Record<string, unknown> | undefined, salt).then(hash => {
        const key = changedKey(entry.call, hash);
        if (!stopped) stopHash = follow(key, value => hear(entry, key, salt, value));
      });
    }
    entry.unwatch = () => {
      stopped = true;
      stopHash?.();
      mine.entries -= 1;
      if (entry.past) mine.past -= 1;
      if (mine.past === 0 && mine.any !== undefined) {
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

  const streamFailed = (entry: Entry, problem: unknown): void => warn(`The stream of "${entry.call}" failed: ${problem instanceof Error ? problem.message : String(problem)}`);

  /** An answer from a stream. It is newer than a fetch on its way, so that one is let go, unless that fetch is for a known change. */
  const pushed = (entry: Entry, answer: unknown): void => {
    let value = answer;
    if (typeof answer === 'function') {
      // The change may or may not be in the answer that is coming, and with no answer there is nothing to change.
      if (entry.inflight !== undefined || entry.snapshot.value === undefined) return markOld(entry);
      try {
        value = (answer as (last: unknown) => unknown)(entry.snapshot.value);
      } catch (problem) {
        return streamFailed(entry, problem);
      }
    }
    const known = callOf(entry.call);
    if (known === undefined || options.mayHold?.(entry.call) === false) return;
    const issues = validate(value, known.returns, entry.call);
    if (issues.length > 0) return warn(`An answer its stream sent for "${entry.call}" does not fit what the call returns, so it was left out: ${issues.slice(0, 3).join('; ')}.`);
    if (entry.owed || entry.heard !== undefined) {
      // Shown, and the fetch for the change goes on, with its wait after a failure.
      const { error: _error, ...rest } = entry.snapshot;
      entry.snapshot = { ...rest, status: 'ready', value, at: now(), stale: true };
    } else {
      if (entry.inflight !== undefined) {
        entry.turn += 1;
        abort(entry);
        entry.inflight = undefined;
        entry.again = false;
      }
      if (entry.retryTimer !== undefined) clearTimeout(entry.retryTimer);
      entry.retryTimer = undefined;
      entry.snapshot = { status: 'ready', value, at: now(), stale: false, fetching: false };
    }
    for (const listener of [...entry.listeners]) listener();
  };

  /** Someone listens again, or there is no stream any more: it is not ended later. */
  const stayLive = (entry: Entry): void => {
    if (entry.lingerTimer !== undefined) clearTimeout(entry.lingerTimer);
    entry.lingerTimer = undefined;
  };

  /** The last listener left. The stream ends in a moment, unless one comes back. Until then nothing it says is missed. */
  const leaveLive = (entry: Entry): void => {
    if (entry.endLive === undefined) return;
    stayLive(entry);
    entry.lingerTimer = setTimeout(() => {
      entry.endLive?.();
      // No one hears a change from here on, so the next one to show it asks again.
      if (entry.inflight !== undefined) entry.again = true;
      publish(entry, { stale: true });
    }, linger);
    (entry.lingerTimer as { unref?: () => void }).unref?.();
  };

  /** Opens the entry's stream, when the site gave one for its call and none is open. */
  const goLive = (entry: Entry): void => {
    const open = options.live === undefined ? undefined : ownValue(options.live, entry.call);
    if (open === undefined || entry.endLive !== undefined || closed || settling !== undefined) return;
    let on = true;
    let stop: (() => void) | undefined;
    const end = (): void => {
      on = false;
      if (entry.endLive === end) {
        entry.endLive = undefined;
        stayLive(entry);
      }
      try {
        stop?.();
      } catch (problem) {
        streamFailed(entry, problem);
      }
      stop = undefined;
    };
    entry.endLive = end;
    try {
      stop = open((entry.input ?? {}) as Readonly<Record<string, unknown>>, {
        next: answer => {
          if (on) pushed(entry, answer);
        },
        changed: () => {
          if (on) markOld(entry);
        },
      });
      // It was ended while it opened, before there was a way to end it.
      if (!on) end();
    } catch (problem) {
      end();
      streamFailed(entry, problem);
    }
  };

  const drop = (key: string, entry: Entry): void => {
    entry.endLive?.();
    if (entry.retryTimer !== undefined) clearTimeout(entry.retryTimer);
    entry.unwatch?.();
    entry.unwatch = undefined;
    // Another may have its place by now.
    if (entries.get(key) === entry) entries.delete(key);
    entry.heard = undefined;
    // A handle may still hold it. It has no answer from here on: what forgets later would not find it (0092).
    entry.turn += 1;
    abort(entry);
    entry.snapshot = { status: 'pending', stale: false, fetching: false };
  };

  const entryFor = (call: string, input: unknown): Entry => {
    const key = keyOf(call, input);
    let entry = entries.get(key);
    if (entry === undefined) {
      entry = { call, input, snapshot: { status: 'pending', stale: false, fetching: false }, listeners: new Set(), inflight: undefined, stop: undefined, again: false, owed: false, heard: undefined, dropTimer: undefined, unwatch: undefined, endLive: undefined, lingerTimer: undefined, waiters: 0, problem: undefined, retryTimer: undefined, began: 0, past: false, turn: 0 };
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
  const fail = (entry: Entry, error: string, problem: unknown = new Error(error)): void => {
    entry.problem = problem;
    const failures = (entry.snapshot.failures ?? 0) + 1;
    const wait = Math.min(backoff.most, backoff.first * 2 ** (failures - 1));
    publish(entry, { status: 'failed', error, fetching: false, failures, retryAt: now() + wait });
    scheduleRetry(entry);
  };

  /** A person asked, so a failed entry is tried again at once and not after its wait. */
  const endWait = (entry: Entry): void => {
    if (entry.retryTimer !== undefined) clearTimeout(entry.retryTimer);
    entry.retryTimer = undefined;
    if (entry.snapshot.retryAt === undefined) return;
    const { retryAt: _wait, ...rest } = entry.snapshot;
    entry.snapshot = rest;
  };

  /** Starts one fetch for an entry. Two askers share it. A change that comes while it runs gives one more after it, never more. A failure waits out its back-off first. */
  const fetchEntry = (entry: Entry): Promise<void> => {
    if (entry.inflight !== undefined) return entry.inflight;
    const shut = options.closed?.(entry.call);
    if (shut !== undefined) {
      if (entry.snapshot.status !== 'failed' || entry.snapshot.error !== shut) {
        entry.problem = new Error(shut);
        publish(entry, { status: 'failed', error: shut, fetching: false });
      }
      return Promise.resolve();
    }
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
    entry.began = started;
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
          // Something changed while it was on its way: it is shown, and asked again, now or when next shown.
          entry.owed = entry.again;
          // The same answer again keeps the one there was, so whatever shows it can tell there is nothing to draw (issue 422).
          const last = entry.snapshot.value;
          entry.snapshot = { status: 'ready', value: sameAnswer(last, value) ? last : value, at: now(), stale: entry.again, fetching: false };
          for (const listener of [...entry.listeners]) listener();
        }
      } catch (problem) {
        if (entry.turn === turn) fail(entry, problem instanceof Error ? problem.message : String(problem), problem);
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
          stayLive(entry);
          // Before the fetch, so no change falls between the two.
          goLive(entry);
          if (entry.dropTimer !== undefined) clearTimeout(entry.dropTimer);
          // A failed entry is not asked again by each new listener: it waits out its back-off, then is tried once for all of them.
          if (settling === undefined && (entry.snapshot.status !== 'ready' || isOld(entry))) void fetchEntry(entry);
          return () => {
            if (!entry.listeners.delete(listener)) return;
            if (entry.listeners.size === 0) leaveLive(entry);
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
      entry.waiters += 1;
      try {
        await fetchEntry(entry);
        // A signal waited to be compared with that answer. When it was from before the change, the next one is on its way.
        if (entry.heard !== undefined) {
          await entry.heard.done;
          await entry.inflight;
        }
      } finally {
        entry.waiters -= 1;
      }
      const after: QuerySnapshot = entry.snapshot;
      if (after.status === 'ready') return after.value;
      throw new Error(after.error ?? `The call "${call}" failed.`);
    },
    async ask(call, input, signal) {
      const entry = entryFor(call, input);
      const begins = entry.inflight === undefined;
      // Marked old on its way: that answer may be from before the change, so the one after it is waited for.
      const late = !begins && entry.again;
      // A signal waits to be compared with that answer. Whether it is from before the change is known then.
      const heard = begins ? undefined : entry.heard;
      if (begins) endWait(entry);
      let withdraw = (): void => undefined;
      const withdrawn = new Promise<void>(done => (withdraw = done));
      signal?.addEventListener('abort', withdraw, { once: true });
      const answered = async (): Promise<void> => {
        await fetchEntry(entry);
        await heard?.done;
        if ((late || heard !== undefined) && entry.snapshot.stale && signal?.aborted !== true) await fetchEntry(entry);
      };
      entry.waiters += 1;
      const work = answered();
      const { began } = entry;
      try {
        await Promise.race([work, withdrawn]);
      } finally {
        entry.waiters -= 1;
        signal?.removeEventListener('abort', withdraw);
      }
      if (signal?.aborted === true) {
        // It began this request and no one else wants it, so it is stopped.
        if (begins && entry.began === began && entry.inflight !== undefined && entry.waiters === 0 && entry.listeners.size === 0) {
          entry.turn += 1;
          abort(entry);
          entry.inflight = undefined;
          entry.again = false;
          publish(entry, { fetching: false });
          // The answer it would have been compared with does not come.
          if (entry.heard !== undefined) markOld(entry);
        }
        throw new Error(`The call "${call}" was withdrawn.`);
      }
      if (entry.snapshot.status === 'ready') return entry.snapshot.value;
      throw entry.snapshot.status === 'failed' ? entry.problem : new Error(`The call "${call}" was let go before its answer came.`);
    },
    invalidate(calls, where, since, but, made) {
      const answered = but === undefined ? undefined : entries.get(keyOf(but.call, but.input));
      for (const [, entry] of entries) {
        if (!calls.includes(entry.call) || entry === answered) continue;
        if (since !== undefined && entry.began > since) continue;
        if (where !== undefined && !Object.entries(where).every(([field, wanted]) => ownValue(entry.input as Record<string, unknown> | undefined, field) === wanted)) continue;
        endWait(entry);
        acted(entry, made);
      }
    },
    prime(call, input, value) {
      const known = callOf(call);
      if (known === undefined || options.mayHold?.(call) === false || validate(value, known.returns, call).length > 0) return false;
      const entry = entryFor(call, input);
      entry.owed = false;
      entry.snapshot = { status: 'ready', value, at: now(), stale: false, fetching: false };
      for (const listener of [...entry.listeners]) listener();
      return true;
    },
    forget(calls, asked = false) {
      if (asked) {
        if (settling !== undefined) clearTimeout(settling);
        settling = setTimeout(() => {
          settling = undefined;
          // Asked again only if someone still listens: by now a question that held the visitor's value has been let go.
          for (const entry of [...entries.values()]) {
            if (entry.listeners.size === 0) continue;
            goLive(entry);
            if (entry.snapshot.status === 'pending') void fetchEntry(entry);
          }
        }, 0);
      }
      for (const [key, entry] of [...entries]) {
        const listed = calls.includes(entry.call);
        if (!listed && !(asked && entry.input !== undefined && entry.input !== null)) continue;
        entry.endLive?.();
        entry.turn += 1;
        abort(entry);
        entry.again = false;
        entry.owed = false;
        entry.heard = undefined;
        entry.inflight = undefined;
        if (entry.retryTimer !== undefined) clearTimeout(entry.retryTimer);
        entry.retryTimer = undefined;
        entry.snapshot = { status: 'pending', stale: false, fetching: false };
        for (const listener of [...entry.listeners]) listener();
        if (entry.listeners.size === 0) {
          if (entry.dropTimer !== undefined) clearTimeout(entry.dropTimer);
          drop(key, entry);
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
      if (settling !== undefined) clearTimeout(settling);
      for (const entry of entries.values()) {
        if (entry.dropTimer !== undefined) clearTimeout(entry.dropTimer);
        if (entry.retryTimer !== undefined) clearTimeout(entry.retryTimer);
        entry.unwatch?.();
        entry.endLive?.();
        entry.heard = undefined;
        entry.turn += 1;
        abort(entry);
        entry.snapshot = { ...entry.snapshot, fetching: false };
      }
      entries.clear();
    },
  };
}
