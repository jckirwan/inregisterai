import { ownValue } from '../own.ts';
import type { Api, Call, StateSlice } from '@inregister/definition';
import type { Cache } from './cache.ts';
import { forgetKept, insideOf, readKept } from './keep.ts';
import { stateAt, withStateAt } from './store.ts';
import type { ContractState, Store } from './store.ts';

/**
 * The signed-in visitor as state (record 0060).
 *
 * The product's own slice, `visitor`, says only where the visitor is: `unknown` until the gateway answers, `signed-in`,
 * `signed-out`, or `expired` when a call was refused after the gateway's one refresh. It never holds a token, a name or
 * anything else about the visitor: who they are is the backend's to say, through a call. It joins the one store only
 * when an API takes a visitor's session; a site with no sign-in has no such slice and makes no new request.
 */
export type VisitorStatus = 'unknown' | 'signed-in' | 'signed-out' | 'expired';

/** The name of the product's slice. The check keeps it from every owner (IR650). */
export const VISITOR_SLICE = 'visitor';

/** The shape of the product's slice, so a page can bind `@state.visitor.status`. */
export const VISITOR_SHAPE: StateSlice = {
  purpose: 'Where the visitor is: unknown, signed in, signed out, or signed out because the session ran out.',
  shape: { type: 'object', properties: { status: { enum: ['unknown', 'signed-in', 'signed-out', 'expired'] } }, required: ['status'] },
  initial: { status: 'unknown' },
};

const VISITOR_SOURCES: readonly string[] = ['visitor-session', 'provider'];
/** The longest the layer waits for the gateway to say who is signed in before the sign-in step may show. Nothing waits for ever. */
export const SESSION_WAIT = 5000;
/** The first wait before asking again when the gateway cannot tell (0075). It doubles, up to SESSION_RETRY_MOST. */
export const SESSION_RETRY = 2000;
export const SESSION_RETRY_MOST = 30_000;

/** What the session needs of the client: the two gateway calls the generated client has. */
export interface SessionClient {
  session?(): Promise<{ signedIn: boolean; subject?: string }>;
  signOut?(): Promise<void>;
}

export interface VisitorOptions {
  readonly apis: Readonly<Record<string, Api>> | undefined;
  readonly calls: Readonly<Record<string, Call>>;
  readonly slices: Readonly<Record<string, StateSlice>>;
  readonly store: Store<ContractState>;
  /** Writes what is being forgotten. No rule of a slice may refuse it (0125). */
  readonly clearing?: Store<ContractState>;
  readonly cache: () => Cache;
  /** How many fetches the cache has begun. Left out, every call of a visitor who arrives is marked old, also one asked just then. */
  readonly begun?: () => number;
  readonly client: SessionClient | undefined;
  readonly keepAs: string;
  readonly wait?: number;
  readonly retry?: number;
}

/** The signed-in visitor, as the contract layer offers it. */
export interface Visitor {
  /** True when some API takes a visitor's session. False, and every other method does nothing, for a public site. */
  readonly used: boolean;
  status(): VisitorStatus;
  /**
   * Asks the gateway whether anyone is signed in, and sets the status. Call it after the site's own sign-in step. No answer
   * (a timeout, a network error, any error but 401) is not an answer, and the ask is made again. Someone else may have just
   * signed in, so a visitor shown until then is taken off the page, and held as `unknown`. A site that asks only to look
   * again, with no sign-in step, says `routine: true`, and keeps the visitor as they were.
   */
  check(options?: { readonly routine?: boolean }): Promise<VisitorStatus>;
  /** The layer's own first ask, as it starts. Not made when the site has asked already, so the page starts with one (0148). */
  start(): void;
  /**
   * Signs out by choice: ends the session at the gateway, then forgets every answer and slice that was the visitor's. It
   * rejects when the session could not be ended; this page has forgotten the visitor all the same.
   */
  signOut(): Promise<void>;
  /** A call the gateway refused after its one refresh: the visitor is signed out, and the page's own work is kept. */
  refused(call: string): void;
  /** Is this call's answer the visitor's own? */
  isVisitorCall(call: string): boolean;
  /**
   * Does the answer to this question belong to a visitor? The one test for what goes when they leave: the call is theirs, or
   * what it is asked with reads a slice that holds their values.
   */
  theirs(item: { readonly call: string; readonly input?: unknown }): boolean;
  /** May this call be made and its answer kept now? A visitor's call only while someone is signed in. */
  mayHold(call: string): boolean;
  /** Counts every forgetting. A call that began under one count and ends under another is the old visitor's, and is dropped. */
  turn(): number;
  /** The state as it may be: while no one is signed in, every slice marked as the visitor's is its initial value. */
  screen(next: ContractState): ContractState;
  /**
   * The gateway's opaque subject for the visitor signed in now, or last, when their session ran out. Never a token or a
   * name: only a keyed hash, so the page can tell the same visitor came back. A chosen sign-out forgets it.
   */
  subject(): string | undefined;
  /** Resolves once the status is known and no sign-in is waiting for its answer, or the layer is closed. */
  settled(): Promise<void>;
  /** A sign-in may have happened and the ask about it has not answered: what is the visitor's waits. */
  asking(): boolean;
  /** Counts each time a visitor who was shown left the page. What was begun or drawn under one count is not the next one's. */
  left(): number;
  /** Aborts when the visitor shown now leaves. */
  signal(): AbortSignal | undefined;
  /** For a visitor's slice, whose it is now, to say when it is sent to other tabs. `null` for any other slice. */
  tag(name: string): string | undefined | null;
  /** Do these state paths reach a slice marked as the visitor's? */
  writes(paths: readonly string[]): boolean;
  /** Is any slice marked as the visitor's? Only then could a value have been read from one. */
  keeps(): boolean;
  /** May this slice be read from storage, and written to it, now? A visitor's only when that area says it is theirs. */
  mayKeep(name: string): boolean;
  close(): void;
}

/** Is this call's answer the visitor's own, by what these calls and APIs say: marked so, or made with their session. */
export function isVisitorIn(calls: Readonly<Record<string, Call>>, apis: Readonly<Record<string, Api>> | undefined, name: string): boolean {
  const call = ownValue(calls, name);
  const api = call?.backend?.api;
  const source = api === undefined ? undefined : ownValue(apis, api)?.session?.source;
  return call?.visitor === true || (source !== undefined && VISITOR_SOURCES.includes(source));
}

/** Is an error the gateway's 401, which means the visitor is signed out? */
export function isSignedOut(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { status?: unknown }).status === 401;
}

/** The shared state paths a value written in the definition reads, at any depth. */
function statesRead(value: unknown, found: string[] = []): string[] {
  if (typeof value !== 'object' || value === null) return found;
  const bound = (value as { $bind?: unknown }).$bind;
  if (typeof bound === 'string') {
    if (bound.startsWith('state.')) found.push(bound.slice('state.'.length));
    return found;
  }
  for (const item of Object.values(value)) statesRead(item, found);
  return found;
}


/**
 * How many visitors had left when this state was made, for a drawer that is given state and no layer (0092). Kept beside
 * the product's slice, which every later state carries on unchanged until the visitor's place changes again.
 */
const DEPARTURES = new WeakMap<object, number>();

export function departuresIn(state: ContractState): number {
  const value = stateAt(state, VISITOR_SLICE);
  return typeof value === 'object' && value !== null ? (DEPARTURES.get(value) ?? 0) : 0;
}

export function createVisitor(options: VisitorOptions): Visitor {
  const { apis = {}, calls, slices, store, clearing = store, keepAs } = options;
  const used = Object.values(apis).some(api => VISITOR_SOURCES.includes(api.session?.source ?? 'none'));
  // A site with no sign-in: nothing is read, nothing joins the store, nothing is asked.
  if (!used) {
    return { used, status: () => 'signed-out', check: async () => 'signed-out', start: () => undefined, signOut: async () => undefined, refused: () => undefined, isVisitorCall: () => false, theirs: () => false, mayHold: () => true, turn: () => 0, screen: next => next, subject: () => undefined, settled: async () => undefined, writes: () => false, keeps: () => false, mayKeep: () => true, asking: () => false, left: () => 0, signal: () => undefined, tag: () => null, close: () => undefined };
  }
  const sourceOfCall = (name: string): string => {
    const api = ownValue(calls, name)?.backend?.api;
    return (api === undefined ? undefined : ownValue(apis, api)?.session?.source) ?? 'none';
  };
  const visitorCalls = Object.keys(calls).filter(name => isVisitorIn(calls, apis, name));
  /** Calls that go through the gateway. Its 401 means the visitor is signed out; a public API's 401 is that API's own business. */
  const gatewayCalls = Object.keys(calls).filter(name => sourceOfCall(name) !== 'none');
  // Worked out each time, since slices join and leave. Which are the visitor's is as built: `setContract` keeps it so.
  const visitorSlices = (): string[] => Object.keys(slices).filter(name => ownValue(slices, name)?.visitor === true);
  const reaches = (path: string, name: string): boolean => path === name || path.startsWith(`${name}.`) || name.startsWith(`${path}.`);
  const status = (): VisitorStatus => (stateAt(store.get(), `${VISITOR_SLICE}.status`) as VisitorStatus | undefined) ?? 'unknown';
  /** The product's slice as it is written, with the count of those who have left beside it. */
  const at = (status: VisitorStatus): { readonly status: VisitorStatus } => {
    const value = { status };
    DEPARTURES.set(value, left);
    return value;
  };
  const setStatus = (next: VisitorStatus): void => store.set(withStateAt(store.get(), VISITOR_SLICE, at(next)));

  // The product's slice joins the one store. A value already there (the layer made again) is kept.
  if (stateAt(store.get(), VISITOR_SLICE) === undefined) store.set(withStateAt(store.get(), VISITOR_SLICE, VISITOR_SHAPE.initial));

  let channel: BroadcastChannel | undefined;
  let forgotten = 0;
  let subject: string | undefined;
  let left = 0;
  let epoch = new AbortController();
  /**
   * Signing out, or signed out: an ask begun before the sign-out settled does not bring its visitor back. With no subject
   * to tell by, it brings no one.
   */
  let out: { readonly who: string | undefined; upTo: number; others: boolean } | undefined;
  /**
   * Whose kept slices are in each storage area (0075): the subject, kept beside them in that same area, since one tab's
   * storage can outlive what another tab did. Storage can be read and changed by any script on the site, so this only
   * ever leads to forgetting more, never to showing more.
   */
  const ownedBy = `${keepAs}:visitor-owner`;
  const AREAS = ['tab', 'browser'] as const;
  type Area = (typeof AREAS)[number];
  const storage = (area: Area): Storage | undefined => {
    try {
      return area === 'tab' ? globalThis.sessionStorage : globalThis.localStorage;
    } catch {
      return undefined;
    }
  };
  const ownerOf = (area: Area): string | undefined => {
    try {
      return storage(area)?.getItem(ownedBy) ?? undefined;
    } catch {
      return undefined;
    }
  };
  const writeOwner = (who: string | undefined): void => {
    for (const area of AREAS) {
      try {
        if (who === undefined) storage(area)?.removeItem(ownedBy);
        else storage(area)?.setItem(ownedBy, who);
        // The one marker all tabs once shared says nothing about what is in this area. It is not believed, and goes.
        storage(area)?.removeItem(`${keepAs}:visitor-subject`);
      } catch {
        // Storage that is switched off keeps nothing, so there is nothing to tell apart.
      }
    }
  };
  /** Every answer and slice that was the visitor's is forgotten: the cache, the store and storage. Public content stays. */
  const forget = (next: 'signed-out' | 'expired' | 'unknown', tell: boolean): void => {
    forgotten += 1;
    if (status() === 'signed-in') {
      left += 1;
      epoch.abort();
      epoch = new AbortController();
    }
    // A chosen sign-out forgets who it was. A session that ran out keeps it, so the same visitor can have their work back.
    if (next === 'signed-out') {
      subject = undefined;
      writeOwner(undefined);
    }
    if (next === 'unknown') subject = undefined;
    // One who was shown is leaving: what anyone asked with an input may have held their value, so it goes too (0092).
    options.cache().forget(visitorCalls, status() === 'signed-in');
    let state = store.get();
    for (const name of visitorSlices()) {
      if (stateAt(state, name) !== undefined) state = withStateAt(state, name, ownValue(slices, name)?.initial);
    }
    state = withStateAt(state, VISITOR_SLICE, at(next));
    clearing.set(state);
    // Held as unknown, storage is left alone: it may be the next visitor's. Their answer sorts each area by its marker.
    if (next !== 'unknown') forgetKept(visitorSlices(), keepAs);
    if (tell) channel?.postMessage({ kind: next });
  };

  /** A sign-in another tab says it has: whose, and whether this tab may pass on a different answer, once. */
  interface Told {
    readonly who: string | undefined;
    readonly relayed: boolean;
    /** Nothing learned from this ask is told back. */
    readonly quiet?: boolean;
  }
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(`${keepAs}:visitor`);
    channel.onmessage = (event: MessageEvent<unknown>) => {
      const data = typeof event.data === 'object' && event.data !== null ? (event.data as { kind?: unknown; subject?: unknown; relayed?: unknown }) : {};
      // Another tab signed out, or found no one signed in: this tab forgets too.
      if (data.kind === 'signed-out' || (data.kind === 'expired' && status() === 'signed-in')) {
        end();
        forget(data.kind, false);
      } else if (data.kind === 'expired' && status() === 'unknown') {
        // The ask under way may be answered by the session that just ended: it is dropped, and asked again.
        end();
        void check({ who: undefined, relayed: true, quiet: true });
      } else if (data.kind === 'signed-in') {
        // Another tab signed in: this tab asks the gateway, and believes only it. The same visitor changes nothing.
        const who = typeof data.subject === 'string' ? data.subject : undefined;
        const same = who !== undefined && who === subject;
        if (out !== undefined && who !== undefined && out.who !== undefined && who !== out.who) out.others = true;
        if (status() === 'signed-in') {
          if (same) return;
          hold();
        } else if (!same) ended += 1;
        suspect();
        void check({ who, relayed: data.relayed === true });
      }
    };
  }

  let again: ReturnType<typeof setTimeout> | undefined;
  let pause = options.retry ?? SESSION_RETRY;
  let closed = false;
  /** Asks begun, and the newest one whose answer was taken: an older answer that comes later is dropped. */
  let asked = 0;
  let answered = 0;
  /** Sign-ins ended since the start: an ask begun before one ended says nothing about now. */
  let ended = 0;
  /** At first load, the longest the page stays unknown. */
  let deadline: ReturnType<typeof setTimeout> | undefined;
  /** The sign-in step is shown, but the gateway has not yet said that no one is signed in. */
  let unconfirmed = false;
  const stopWaiting = (): void => {
    if (deadline !== undefined) clearTimeout(deadline);
    deadline = undefined;
  };
  /** A sign-in ended here or in another tab: what is still on its way is dropped. */
  const end = (): void => {
    ended += 1;
    unconfirmed = false;
    suspected = undefined;
    wake();
    stopAsking();
    stopWaiting();
  };
  /** The ask from which someone else may have signed in. Kept beside the asks, so no later one can lose it. */
  let suspected: number | undefined;
  const suspect = (): void => {
    // Always the newest: an answer to an ask made before it says nothing about it.
    suspected = asked + 1;
  };
  const stopAsking = (): void => {
    if (again !== undefined) clearTimeout(again);
    again = undefined;
  };

  /** Who waits to hear who the visitor is. */
  const waiting = new Set<() => void>();
  const known = (): boolean => closed || (status() !== 'unknown' && (status() !== 'signed-in' || suspected === undefined));
  const wake = (): void => {
    if (!known()) return;
    for (const finish of [...waiting]) finish();
  };

  /** Nothing waits for ever: the sign-in step may show. Nothing is forgotten, and no visitor slice is shown. */
  const startWaiting = (wait: number): void => {
    if (status() !== 'unknown' || deadline !== undefined || closed) return;
    deadline = setTimeout(() => {
      if (status() !== 'unknown') return;
      unconfirmed = true;
      setStatus('signed-out');
    }, wait);
  };
  /** Someone else may be signed in: what was shown goes at once, and nothing of it still on its way lands. */
  const hold = (): void => {
    end();
    forget('unknown', false);
    startWaiting(options.wait ?? SESSION_WAIT);
  };

  /** No answer: the visitor shown stays, unless someone else may have signed in. Either way it is asked again. */
  const unanswered = (told: Told | undefined, routine: boolean): void => {
    if (suspected !== undefined && status() === 'signed-in') hold();
    again = setTimeout(() => void check(told, routine), pause);
    pause = Math.min(pause * 2, SESSION_RETRY_MOST);
  };

  /** The gateway names a visitor. */
  const someone = (who: string | undefined, told: Told | undefined): void => {
    if (out !== undefined) out.others = true;
    const before = status();
    // No subject is never the same visitor, even on a page already signed in: a second sign-in cannot be told apart.
    const changed = who === undefined || who !== subject;
    // The one shown goes first, from memory and the cache. Storage is left: it may already be this visitor's.
    if (before === 'signed-in' && changed) forget('unknown', false);
    // Each area's slices stay only when its own marker names this visitor. Otherwise they go before anything reads them.
    for (const area of AREAS) {
      if (who === undefined || ownerOf(area) !== who) forgetKept(visitorSlices(), keepAs, [area]);
    }
    subject = who;
    writeOwner(who);
    const arrived = status() !== 'signed-in';
    // Whoever asks as the status changes asks as this visitor already, so it is not asked again below (0148).
    const asOf = options.begun?.();
    if (arrived) {
      // Kept slices already in the store were held at their starting values: they are read back now, in the same write as
      // the status. A slice that joins later reads its own.
      const next = withStateAt(store.get(), VISITOR_SLICE, at('signed-in'));
      const here = Object.fromEntries(visitorSlices().filter(name => stateAt(next, name) !== undefined).map(name => [name, ownValue(slices, name) as StateSlice]));
      store.set(readKept(here, next, keepAs, insideOf(slices)));
    }
    // Other tabs are told of a new visitor. What one of them said is passed on only when the answer differs, and once.
    if (told === undefined) {
      if (arrived) channel?.postMessage({ kind: 'signed-in', subject });
    } else if (!told.relayed && told.who !== who) channel?.postMessage({ kind: 'signed-in', subject, relayed: true });
    // What waited for a visitor, or was the last one's, is fetched now.
    if (arrived) options.cache().invalidate(visitorCalls, undefined, asOf);
  };

  /** The gateway says no one is signed in. */
  const noOne = (quiet: boolean): void => {
    const before = status();
    // The session ended somewhere else. What was the visitor's goes, as at any sign-out.
    if (before === 'signed-in') return forget('expired', true);
    // Anything of a visitor's left in storage from before is old, and goes.
    if (before === 'unknown' || unconfirmed) forget('signed-out', false);
    // A tab still showing a visitor is told. One that is not takes no notice.
    if (!quiet) channel?.postMessage({ kind: 'expired' });
  };

  const check = async (told: Told | undefined, routine = false): Promise<VisitorStatus> => {
    stopAsking();
    if (!routine && told === undefined) suspect();
    const ask = options.client?.session;
    const turn = ++asked;
    const began = ended;
    const wait = options.wait ?? SESSION_WAIT;
    startWaiting(wait);
    let signedIn = false;
    let who: string | undefined;
    if (ask !== undefined) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const limit = new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => reject(new Error('The gateway did not answer in time.')), wait);
        });
        const answer = await Promise.race([ask.call(options.client), limit]);
        signedIn = answer.signedIn === true;
        who = signedIn && typeof answer.subject === 'string' ? answer.subject : undefined;
      } catch (error) {
        if (!isSignedOut(error)) {
          // Only the newest ask is made again, and only if nothing ended meanwhile.
          if (!closed && turn === asked && began === ended) unanswered(told, routine);
          return status();
        }
      } finally {
        if (timer !== undefined) clearTimeout(timer);
      }
    }
    if (closed || turn < answered || began !== ended) return status();
    // Signed out here since it was asked: the same visitor is not brought back by an old answer.
    if (signedIn && out !== undefined && turn <= out.upTo && (who === undefined || out.who === undefined || who === out.who)) return status();
    answered = turn;
    // An ask begun before the suspicion says nothing about who may have signed in since.
    if (suspected !== undefined && turn >= suspected) suspected = undefined;
    stopAsking();
    stopWaiting();
    pause = options.retry ?? SESSION_RETRY;
    if (signedIn) someone(who, told);
    else noOne(told?.quiet === true);
    unconfirmed = false;
    wake();
    return status();
  };

  /** The page as it was comes back from the browser's cache: whoever it shows may not be signed in any more. */
  const shownAgain = (event: Event): void => {
    if ((event as PageTransitionEvent).persisted !== true) return;
    if (status() === 'signed-in') hold();
    void check(undefined, false);
  };
  /** With no channel to hear other tabs on, a tab that is looked at again asks who is there. */
  const lookedAt = (): void => {
    if (document.visibilityState === 'visible') void check(undefined, true);
  };
  const host = typeof window === 'undefined' ? undefined : window;
  host?.addEventListener?.('pageshow', shownAgain);
  const page = channel === undefined && typeof document !== 'undefined' ? document : undefined;
  page?.addEventListener?.('visibilitychange', lookedAt);

  return {
    used,
    status,
    check: given => check(undefined, given?.routine === true),
    start() {
      if (asked === 0) void check(undefined);
    },
    async signOut() {
      end();
      // This page and the other tabs forget first, so a gateway that does not answer keeps nothing on screen.
      // A sign-out tried again still knows who was leaving, unless someone else has been here since.
      const who = status() === 'signed-in' ? subject : (subject ?? (out?.others === false ? out.who : undefined));
      const leaving = { who, upTo: Number.POSITIVE_INFINITY, others: false };
      out = leaving;
      forget('signed-out', true);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          options.client?.signOut?.(),
          new Promise<never>((_resolve, reject) => {
            timer = setTimeout(() => reject(new Error('The sign-out got no answer in time, so the session may not have ended.')), options.wait ?? SESSION_WAIT);
          }),
        ]);
      } finally {
        if (timer !== undefined) clearTimeout(timer);
        leaving.upTo = asked;
        // A tab may have asked, and found the visitor still there, while this was on its way: told again, unless someone
        // else has signed in since.
        // A later signOut() tells them itself.
        if (out === leaving && !leaving.others && !closed) channel?.postMessage({ kind: 'signed-out' });
      }
    },
    refused(call) {
      // The gateway already refreshed once and tried again. The layer never retries, so a refusal can never loop.
      if (!gatewayCalls.includes(call) || status() !== 'signed-in') return;
      end();
      forget('expired', true);
    },
    isVisitorCall: call => visitorCalls.includes(call),
    theirs: item => visitorCalls.includes(item.call) || statesRead(item.input).some(path => visitorSlices().some(name => reaches(path, name))),
    mayHold: call => !visitorCalls.includes(call) || status() === 'signed-in',
    turn: () => forgotten,
    screen(next) {
      if (stateAt(next, `${VISITOR_SLICE}.status`) === 'signed-in') return next;
      let state = next;
      for (const name of visitorSlices()) {
        const initial = ownValue(slices, name)?.initial;
        if (stateAt(state, name) !== undefined && JSON.stringify(stateAt(state, name)) !== JSON.stringify(initial)) state = withStateAt(state, name, initial);
      }
      return state;
    },
    subject: () => subject,
    settled() {
      if (known()) return Promise.resolve();
      return new Promise(done => {
        const finish = (): void => {
          stop();
          waiting.delete(finish);
          done();
        };
        const stop = store.subscribe(wake);
        waiting.add(finish);
      });
    },
    asking: () => suspected !== undefined && status() === 'signed-in',
    left: () => left,
    signal: () => epoch.signal,
    tag: name => (visitorSlices().includes(name) ? (status() === 'signed-in' ? subject : undefined) : null),
    writes: paths => paths.some(path => visitorSlices().some(name => reaches(path, name))),
    keeps: () => visitorSlices().length > 0,
    mayKeep(name) {
      const keep = visitorSlices().includes(name) ? ownValue(slices, name)?.keep : undefined;
      if (keep !== 'tab' && keep !== 'browser') return true;
      return status() === 'signed-in' && subject !== undefined && ownerOf(keep) === subject;
    },
    close() {
      closed = true;
      wake();
      host?.removeEventListener?.('pageshow', shownAgain);
      page?.removeEventListener?.('visibilitychange', lookedAt);
      stopAsking();
      stopWaiting();
      channel?.close();
    },
  };
}
