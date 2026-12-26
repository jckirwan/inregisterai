import { ownValue } from '../own.ts';
import type { StateSlice } from '@inregister/definition';
import { ownerOfName, sliceOfPath } from '@inregister/definition/plan';
import type { Plan } from '@inregister/definition/plan';
import { closestOf } from './closest.ts';
import { createKeeper, forgetKept, insideOf, readKept, stillFits } from './keep.ts';
import { unfit } from './judge.ts';
import type { Constraints } from './judge.ts';
import { initialState, stateAt, withStateAt } from './store.ts';
import type { ContractState, Store } from './store.ts';

/**
 * Just-in-time activation of owners of state ([0013](../../../../docs/decisions/0013-just-in-time-activation.md), [0023](../../../../docs/decisions/0023-state-pieces-tiers-file-and-one-api-cache.md)).
 *
 * The core knows no framework. Activation happens from events and effects (`need`, `enter`, a cold `run`), never while
 * a page is being drawn, and `ask` only reads. The set of active owners only grows.
 */

/** What a caller is told about a name. `error` is not for good: the next `need`, `enter` or `run` tries again. */
export type Answer =
  | { readonly status: 'ready'; readonly value: unknown }
  | { readonly status: 'pending'; readonly owner: string }
  | { readonly status: 'absent'; readonly closest: readonly string[] }
  | { readonly status: 'error'; readonly owner: string; readonly reason: string; readonly at: number };

/** Why something asked: the name of the page, the event or the effect. It is kept in the report. */
export type Reason = string;

/** What the layer says about itself, for the console, the performance panel and tests. */
export type Report =
  | { readonly kind: 'activated'; readonly owner: string; readonly tier: 'always' | 'page' | 'ask' | 'fallback'; readonly by: string; readonly page?: string; readonly ms: number; readonly failed?: string }
  | { readonly kind: 'warmed'; readonly owner: string; readonly page: string }
  | { readonly kind: 'call'; readonly action: string; readonly outcome: 'superseded' | 'timeout' | 'withdrawn'; readonly waited: number }
  | { readonly kind: 'fallback'; readonly reason: string }
  | { readonly kind: 'drawing'; readonly name: string }
  | { readonly kind: 'refused'; readonly owner: string; readonly what: string };

/** What an owner's own code is handed when it activates. It can write only its own slices and run only its own actions. */
export interface OwnerContext {
  readonly owner: string;
  get(path: string): unknown;
  set(path: string, value: unknown): void;
  run(action: string, args?: Readonly<Record<string, unknown>>): Promise<unknown>;
}

/** What an owner's module exports. */
export interface OwnerModule {
  activate?(context: OwnerContext): void | Promise<void>;
}

/** When the page may activate things: not while it is only being prefetched or prerendered, and not while it is hidden. */
export interface Gate {
  allowed(): boolean;
  /** Calls `then` once allowed (at once when already). Returns a way to give up waiting. */
  whenAllowed(then: () => void): () => void;
}

export interface ActivationOptions {
  readonly plan: Plan;
  /** Every slice of every owner, by name. A slice joins the store when its owner activates. */
  readonly slices: Readonly<Record<string, StateSlice>>;
  /**
   * Every action this site holds, by name. With `slices`, what it was built with: a name the plan gives that is in neither
   * is absent (#381). Left out, the plan is taken at its word.
   */
  readonly actions?: Readonly<Record<string, unknown>>;
  readonly store: Store<ContractState>;
  /** Writes a slice that is leaving or going back to its start, which no rule may refuse (0125). Left out, `store`. */
  readonly clearing?: Store<ContractState>;
  /** What a slice's `must` names (0125). The layer changes it in place, as it does `slices`. */
  readonly constraints?: Constraints;
  readonly keepAs: string;
  /** May this slice be read from storage, and written to it, now? A visitor's only when the storage says it is theirs. */
  readonly mayKeep?: (name: string) => boolean;
  /** Whose a visitor's slice is, when it is sent to other tabs. See `Visitor.tag`. */
  readonly tag?: (name: string) => string | undefined | null;
  /** Each owner's code, loaded when it activates. From the generated `owners.ts`. */
  readonly modules?: Readonly<Record<string, () => Promise<unknown>>>;
  /** Where each owner's code can be fetched from, so it can be warmed. */
  readonly chunks?: Readonly<Record<string, string>>;
  readonly gate?: Gate;
  readonly warm?: (owner: string, address: string) => void;
  readonly idle?: (then: () => void) => void;
  readonly now?: () => number;
  /** A slice is joining the store: what it starts with, after what was kept. The page's address has the last word (0073). */
  readonly joining?: (name: string, value: unknown) => unknown;
  /** Runs an action of the owner, for its own code. */
  readonly runAction: (action: string, args: Readonly<Record<string, unknown>>) => Promise<unknown>;
  /** Throw, rather than only report, when something activates while a page is drawing. Defaults to on under a test runner. */
  readonly throwOnDrawing?: boolean;
  /** Say each report on the console. */
  readonly debug?: boolean;
}

/** One owner may be tried again after a failure no sooner than this. */
export const RETRY_GAP = 2000;

export interface Activation {
  ask(name: string): Answer;
  /** Takes a newer plan: tiers, pages, waits. Owners already active stay active; new `always` owners start. */
  setPlan(next: Plan): void;
  /**
   * Takes newer declarations with their plan. The caller has already put them in `slices` and `actions`; `before` is what
   * each changed or removed slice was, `added` the names not held before. `quiet` are owners the caller has spoken for.
   */
  update(next: Plan, before: Readonly<Record<string, StateSlice>>, added: ReadonlySet<string>, quiet: readonly string[]): void;
  need(name: string, why: Reason): Promise<Answer>;
  /** Makes the owner of this name active, or says why not. For actions that are asked for cold. */
  ensure(name: string, why: Reason): Promise<'ready' | { readonly error: string } | 'absent'>;
  enter(page: string): void;
  active(): readonly string[];
  /** Runs `draw`. Anything that tries to activate meanwhile is refused and reported. */
  whileDrawing<T>(draw: () => T): T;
  onReport(listener: (report: Report) => void): () => void;
  report(report: Report): void;
  /** True, after reporting it (and throwing under a test runner), when a page is drawing and so nothing may activate. */
  refuseWhileDrawing(name: string): boolean;
  /** Whether the owner of a name is active now. */
  isActive(name: string): boolean;
  close(): void;
}

function defaultGate(): Gate {
  const doc = typeof document === 'undefined' ? undefined : document;
  const allowed = (): boolean => doc === undefined || (!(doc as unknown as { prerendering?: boolean }).prerendering && doc.visibilityState !== 'hidden');
  return {
    allowed,
    whenAllowed(then) {
      if (doc === undefined || allowed()) {
        then();
        return () => undefined;
      }
      const off = (): void => {
        doc.removeEventListener('visibilitychange', check);
        doc.removeEventListener('prerenderingchange', check);
      };
      const check = (): void => {
        if (!allowed()) return;
        off();
        then();
      };
      doc.addEventListener('visibilitychange', check);
      doc.addEventListener('prerenderingchange', check);
      return off;
    },
  };
}

function defaultWarm(_owner: string, address: string): void {
  if (typeof document === 'undefined') return;
  // The page may already carry this link, written by the server. Once is enough.
  for (const existing of document.querySelectorAll('link[rel="modulepreload"]')) if (existing.getAttribute('href') === address) return;
  const link = document.createElement('link');
  link.rel = 'modulepreload';
  link.href = address;
  document.head.append(link);
}

function defaultIdle(then: () => void): void {
  const idle = (globalThis as { requestIdleCallback?: (callback: () => void) => number }).requestIdleCallback;
  if (idle !== undefined) idle(then);
  else setTimeout(then, 200);
}

const underTest = (): boolean => typeof process !== 'undefined' && process.env?.['NODE_ENV'] === 'test';

export function createActivation(options: ActivationOptions): Activation {
  const { slices, store, clearing = store, keepAs, mayKeep = () => true, tag } = options;
  // The plan can be replaced while the page runs (the registry's live `plan` key). The active set only grows.
  let plan = options.plan;
  const now = options.now ?? Date.now;
  const gate = options.gate ?? defaultGate();
  const warm = options.warm ?? defaultWarm;
  const idle = options.idle ?? defaultIdle;
  const throwOnDrawing = options.throwOnDrawing ?? underTest();
  const inside = insideOf(slices);
  const keeper = createKeeper(store, keepAs, mayKeep, tag, inside);
  const listeners = new Set<(report: Report) => void>();
  const order: string[] = [];
  const activeSet = new Set<string>();
  const loading = new Map<string, Promise<void>>();
  const failed = new Map<string, { reason: string; at: number }>();
  const warmed = new Set<string>();
  const waiting = new Set<() => void>();
  let drawing = 0;
  let closed = false;

  const report = (made: Report): void => {
    if (options.debug === true) console.info('InRegisterAi:', made);
    for (const listener of listeners) listener(made);
  };

  /** Whether this build has the slice or action of a name. A newer plan may name one it does not (#381). */
  const holds = (name: string): boolean => options.actions === undefined || Object.hasOwn(slices, name) || Object.hasOwn(options.actions, name);
  /** The plan gives this name to an owner, and this build does not have what it names, so it is absent. */
  const unheld = (name: string): boolean => {
    const provided = sliceOfPath(plan.names, name)?.slice;
    return provided !== undefined && !holds(provided);
  };
  const said = new Set<string>();
  /** Says, once for each owner, what the plan names that only a new build can bring. */
  const sayUnheld = (): void => {
    for (const [owner, entry] of Object.entries(plan.owners)) {
      const missing = [...new Set([...entry.provides, ...entry.slices])].filter(name => !holds(name));
      if (missing.length === 0 || said.has(owner)) continue;
      said.add(owner);
      const reason = `The plan names the state owner "${owner}", and this site does not hold ${missing.map(name => `"${name}"`).join(', ')}. The site needs a build to hold them, so until then they answer absent.`;
      report({ kind: 'fallback', reason });
      console.warn(`InRegisterAi: ${reason}`);
    }
  };

  const ownSlices = (owner: string): Record<string, StateSlice> => {
    return Object.fromEntries((ownValue(plan.owners, owner)?.slices ?? []).flatMap(name => (Object.hasOwn(slices, name) ? [[name, slices[name] as StateSlice] as const] : [])));
  };

  /**
   * The slices join the one store. One that is already there keeps its value, unless it is `added`: then what is at its
   * path is only the shell of a slice held inside it, which is kept.
   */
  const fill = (owner: string, added?: ReadonlySet<string>): void => {
    const own = ownSlices(owner);
    let next = store.get();
    for (const name of Object.keys(own).sort((a, b) => a.length - b.length)) {
      const slice = ownValue(own, name) as StateSlice;
      const isNew = added?.has(name) === true;
      if (stateAt(next, name) !== undefined && !isNew) continue;
      const initial = initialState({ [name]: slice });
      const starting = mayKeep(name) ? readKept({ [name]: slice }, initial, keepAs, inside) : initial;
      const value = stateAt(starting, name);
      const before = next;
      next = withStateAt(next, name, options.joining === undefined ? value : options.joining(name, value));
      if (isNew) for (const other of within(name)) if (stateAt(before, other) !== undefined) next = withStateAt(next, other, stateAt(before, other));
    }
    store.set(next);
    keeper.add(own);
  };

  const join = (owner: string): void => {
    fill(owner);
    activeSet.add(owner);
    order.push(owner);
  };

  /** The paths of the slices held inside this one, which are theirs to say and stay as they are. */
  const within = (name: string): string[] => Object.keys(slices).filter(other => other.startsWith(`${name}.`));

  /** A slice back at its starting value, with what other slices hold inside it left as it is. */
  const reset = (name: string): void => {
    const state = store.get();
    let next = withStateAt(state, name, ownValue(slices, name)?.initial);
    for (const other of within(name)) if (stateAt(state, other) !== undefined) next = withStateAt(next, other, stateAt(state, other));
    clearing.set(next);
  };

  const without = (state: unknown, [head = '', ...rest]: readonly string[]): ContractState => {
    const { [head]: inner, ...others } = state as ContractState;
    if (rest.length === 0 || typeof inner !== 'object' || inner === null) return rest.length === 0 ? others : (state as ContractState);
    return { ...others, [head]: without(inner, rest) };
  };

  /** A slice that is gone leaves memory. A visitor's stored copy goes too; any other is left, so a rollback finds it. */
  const remove = (name: string, was: StateSlice): void => {
    keeper.remove([name]);
    const state = store.get();
    if (stateAt(state, name) !== undefined) {
      let next = without(state, name.split('.'));
      for (const other of within(name)) if (stateAt(state, other) !== undefined) next = withStateAt(next, other, stateAt(state, other));
      clearing.set(next);
    }
    if (was.visitor === true) forgetKept([name], keepAs);
  };

  /** A slice declared another way while its value may be held (record 0124, the second table). */
  const redeclare = (name: string, was: StateSlice, is: StateSlice): void => {
    keeper.remove([name]);
    const moved = was.visitor !== is.visitor || was.keep !== is.keep || was.shareAcrossTabs !== is.shareAcrossTabs;
    const held = stateAt(store.get(), name);
    if (moved) {
      if (held !== undefined) reset(name);
      forgetKept([name], keepAs);
      if (held !== undefined) keeper.add({ [name]: is });
      return;
    }
    if (held === undefined) return;
    // Added first, so a value that no longer fits is written over in storage too.
    keeper.add({ [name]: is });
    const shaped = stillFits(is, held, inside(name));
    if (shaped && unfit(is, options.constraints ?? {}, undefined, held).length === 0) return;
    reset(name);
    console.warn(`InRegisterAi: the value of the shared state "${name}" no longer fits ${shaped ? 'what it must be' : 'its shape'}. The starting value is used.`);
  };

  const mark = (owner: string, made: Report): void => {
    try {
      if (typeof performance === 'undefined') return;
      performance.measure(`ir:activate:${owner}`, { start: `ir:activate:${owner}:start`, detail: made });
    } catch {
      // A browser without these marks is no reason to stop.
    }
  };

  const contextFor = (owner: string): OwnerContext => {
    const own = ownSlices(owner);
    const mine = new Set(ownValue(plan.owners, owner)?.provides ?? []);
    return {
      owner,
      get: path => stateAt(store.get(), path),
      set(path, value) {
        if (sliceOfPath(own, path) === undefined) {
          report({ kind: 'refused', owner, what: `wrote "${path}", which is not its own state` });
          throw new Error(`The owner "${owner}" may write only its own state, and "${path}" is not.`);
        }
        store.set(withStateAt(store.get(), path, value));
      },
      run(action, args = {}) {
        if (!mine.has(action)) {
          report({ kind: 'refused', owner, what: `ran "${action}", which is not its own action` });
          return Promise.reject(new Error(`The owner "${owner}" may run only its own actions, and "${action}" is not.`));
        }
        return options.runAction(action, args);
      },
    };
  };

  const activate = (owner: string, tier: 'always' | 'page' | 'ask' | 'fallback', by: Reason, page?: string): Promise<void> => {
    if (activeSet.has(owner)) return Promise.resolve();
    const inFlight = loading.get(owner);
    if (inFlight !== undefined) return inFlight;
    const earlier = failed.get(owner);
    // One owner is tried again at most once every two seconds, so an effect that reruns cannot loop.
    if (earlier !== undefined && now() - earlier.at < RETRY_GAP) return Promise.resolve();
    const entry = ownValue(plan.owners, owner);
    // Nothing of it is in this build: joining would call an owner with no state ready.
    if (entry !== undefined && entry.provides.length > 0 && !entry.provides.some(holds)) return Promise.resolve();
    const started = now();
    try {
      if (typeof performance !== 'undefined') performance.mark(`ir:activate:${owner}:start`);
    } catch {
      // See `mark`.
    }
    const done = (failure?: string): void => {
      const made: Report = { kind: 'activated', owner, tier, by, ...(page === undefined ? {} : { page }), ms: now() - started, ...(failure === undefined ? {} : { failed: failure }) };
      report(made);
      mark(owner, made);
    };
    const loader = ownValue(options.modules, owner);
    if (entry === undefined || !entry.hasCode || loader === undefined) {
      if (entry?.hasCode === true) report({ kind: 'fallback', reason: `The owner "${owner}" has code that is not in this build, so only its data was activated.` });
      join(owner);
      failed.delete(owner);
      done();
      return Promise.resolve();
    }
    const work = (async (): Promise<void> => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const run = (async (): Promise<void> => {
          const module = (await loader()) as OwnerModule;
          await module.activate?.(contextFor(owner));
        })();
        const limit = new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => reject(new Error(`took longer than ${entry.wait} milliseconds to activate`)), entry.wait);
        });
        await Promise.race([run, limit]);
        join(owner);
        failed.delete(owner);
        done();
      } catch (problem) {
        const reason = problem instanceof Error ? problem.message : String(problem);
        failed.set(owner, { reason, at: now() });
        done(reason);
      } finally {
        if (timer !== undefined) clearTimeout(timer);
        loading.delete(owner);
      }
    })();
    loading.set(owner, work);
    return work;
  };

  const refuseWhileDrawing = (name: string): boolean => {
    if (drawing === 0) return false;
    report({ kind: 'drawing', name });
    if (throwOnDrawing) throw new Error(`"${name}" was asked for while a page was being drawn. Activate from an event or an effect, and only read while drawing.`);
    return true;
  };

  const ask = (name: string): Answer => {
    const owner = ownerOfName(plan.names, name);
    if (owner === undefined || unheld(name)) return { status: 'absent', closest: closestOf(name, Object.keys(plan.names).filter(holds)) };
    if (activeSet.has(owner)) return { status: 'ready', value: stateAt(store.get(), name) };
    const failure = failed.get(owner);
    if (failure !== undefined && !loading.has(owner)) return { status: 'error', owner, reason: failure.reason, at: failure.at };
    return { status: 'pending', owner };
  };

  sayUnheld();
  // The `always` owners are in from the start.
  for (const owner of plan.always) void activate(owner, 'always', 'start');

  return {
    ask,
    setPlan(next) {
      plan = next;
      sayUnheld();
      for (const owner of plan.always) void activate(owner, 'always', 'start');
    },
    update(next, before, added, quiet) {
      plan = next;
      for (const [name, was] of Object.entries(before)) {
        const is = ownValue(slices, name);
        if (is === undefined) remove(name, was);
        else redeclare(name, was, is);
      }
      // An owner that was active takes what was added to it. The list of those that have been active only grows.
      for (const owner of activeSet) fill(owner, added);
      for (const owner of quiet) said.add(owner);
      sayUnheld();
      for (const owner of plan.always) void activate(owner, 'always', 'start');
    },
    async need(name, why) {
      if (refuseWhileDrawing(name)) return ask(name);
      const owner = ownerOfName(plan.names, name);
      if (owner !== undefined && !unheld(name)) await activate(owner, 'ask', why);
      return ask(name);
    },
    async ensure(name, why) {
      const owner = ownerOfName(plan.names, name);
      if (owner === undefined || unheld(name)) return 'absent';
      if (!activeSet.has(owner)) {
        if (refuseWhileDrawing(name)) return { error: 'asked while drawing' };
        await activate(owner, 'ask', why);
      }
      const answer = ask(name);
      return answer.status === 'ready' ? 'ready' : { error: answer.status === 'error' ? answer.reason : 'not active yet' };
    },
    enter(page) {
      if (closed || refuseWhileDrawing(page)) return;
      const entry = ownValue(plan.pages, page);
      if (entry === undefined) return;
      let stop: (() => void) | undefined;
      let ran = false;
      stop = gate.whenAllowed(() => {
        ran = true;
        if (stop !== undefined) waiting.delete(stop);
        for (const owner of entry.activates) void activate(owner, 'page', page, page);
        const todo = entry.warms.filter(owner => !activeSet.has(owner) && !warmed.has(owner) && ownValue(plan.owners, owner)?.hasCode === true && ownValue(options.chunks, owner) !== undefined);
        if (todo.length === 0) return;
        idle(() => {
          for (const owner of todo) {
            const address = ownValue(options.chunks, owner);
            if (address === undefined || warmed.has(owner)) continue;
            warmed.add(owner);
            warm(owner, address);
            report({ kind: 'warmed', owner, page });
          }
        });
      });
      if (!ran) waiting.add(stop);
    },
    active: () => [...order],
    whileDrawing(draw) {
      drawing += 1;
      try {
        return draw();
      } finally {
        drawing -= 1;
      }
    },
    onReport(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    report,
    refuseWhileDrawing,
    isActive: name => {
      const owner = ownerOfName(plan.names, name);
      return owner !== undefined && activeSet.has(owner);
    },
    close() {
      closed = true;
      for (const stop of waiting) stop();
      waiting.clear();
      keeper.close();
    },
  };
}
