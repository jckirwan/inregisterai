import { ownValue, setOwn } from '../own.ts';
import type { Action, AnswerMap, Api, Call, StateSlice } from '@inregister/definition';
import { validate } from '@inregister/definition/schema';
import { ownerOfName, sliceOfPath } from '@inregister/definition/plan';
import type { Plan } from '@inregister/definition/plan';
import type { WebPageCard } from '../definition.ts';
import type { ActionRequest } from '../render/render-page.ts';
import { chosenFiles } from './fields.ts';
import { judgeInputs, judgeSlices, reasonOf, showRefusal } from './judge.ts';
import { layerAsks, signalsAreBare } from './one-layer.ts';
import type { Constraints } from './judge.ts';
import { inputOf } from './input.ts';
import { createCache, versionsIn } from './cache.ts';
import type { Cache, Made, Question, QueryHandle } from './cache.ts';
import { isGatewayStream } from './gateway-live.ts';
import type { LiveCall } from './live.ts';
import { createAddressKeeper } from './address-bar.ts';
import { withCalledDays } from './days.ts';
import type { AddressHost } from './address-bar.ts';
import { createActivation } from './activation.ts';
import { overlayStack } from './overlays.ts';
import type { OverlayStack } from './overlays.ts';
import type { ActivationOptions, Answer, Gate, Reason, Report } from './activation.ts';
import { applySets, createStore, stateAt, withStateAt, withoutStateAt, isListEdit, writtenPaths } from './store.ts';
import { constraintsOf, takeContract } from './set-contract.ts';
import { stableText } from './cache.ts';
import type { WebContract } from '../definition.ts';
import type { ContractState, Store } from './store.ts';
import { reaches, shutBy } from './closed.ts';
import { VISITOR_SLICE, createVisitor, isSignedOut, isVisitorIn } from './visitor.ts';
import type { SessionClient, Visitor } from './visitor.ts';

/**
 * The one doorway to the backend, as the layer uses it. The client the generator writes fits this.
 * The names it may be asked for are the calls in the definition's contract.
 */
export interface ContractClient {
  call(name: never, input?: never): Promise<unknown>;
}

/** The same client, as the layer calls it once a name has been checked against the contract's own list. */
interface AnyCall extends SessionClient {
  call(name: string, input?: unknown, init?: { signal?: AbortSignal }): Promise<unknown>;
}

const isEmptyAnswer = (value: unknown): boolean => typeof value === 'object' && value !== null && !Array.isArray(value) && Object.keys(value).length === 0;

/** Does this call only read? A GET does, and so does a call with no method that says it `reads` (0096). Any other may write, also one that says nothing. */
const isRead = ({ backend }: { readonly backend?: Call['backend'] }): boolean => backend?.method === 'GET' || (backend?.method === undefined && backend?.reads === true);

/** When an action's change was made, as the count of requests begun by then, the question it just had answered, if it read, and the versions it made, if it wrote and says. */
interface Changed {
  readonly begun: number;
  readonly answered?: Question;
  readonly made?: Made;
}

/** What became of an action that was asked for. */
export type ActionOutcome =
  | { readonly action: string; readonly status: 'done'; readonly result: unknown }
  /** A field around the press is not valid, so nothing was sent. `field` is its name, and the browser shows its own message on it. */
  | { readonly action: string; readonly status: 'invalid'; readonly field: string; readonly reason: string }
  | { readonly action: string; readonly status: 'failed'; readonly error: Error }
  | { readonly action: string; readonly status: 'unknown' }
  /** The action is waiting for its owner to activate. Told to listeners; the answer that follows is the outcome. */
  | { readonly action: string; readonly status: 'pending' }
  /** A newer run of the same action took the one slot, so this one is not sent. */
  | { readonly action: string; readonly status: 'superseded' }
  /** The owner took longer than its wait. The activation carries on, but this call is not sent later. */
  | { readonly action: string; readonly status: 'timeout'; readonly waited: number }
  /** The caller's signal was aborted before the call was sent. */
  | { readonly action: string; readonly status: 'withdrawn' }
  /** The action's owner could not be activated, so nothing was done. */
  | { readonly action: string; readonly status: 'error'; readonly reason: string };

export interface ContractLayerOptions {
  /** The generated client, from `createClient`. Leave it out for an app with no backend calls, where actions only change shared state. */
  readonly client?: ContractClient;
  /** `contract.state` from the definition. */
  readonly state: Readonly<Record<string, StateSlice>>;
  /** `contract.actions` from the definition. */
  readonly actions: Readonly<Record<string, Action>>;
  /** `contract.constraints` from the definition: what an action's `must` names (0125). */
  readonly constraints?: Constraints;
  /** `contract.calls` from the definition. Used to know which calls exist, and which fields each must be given. */
  readonly calls?: Readonly<Record<string, Call>>;
  /**
   * `contract.apis` from the definition. Only their session sources are read (0060): when an API takes a visitor's session,
   * the layer keeps the `visitor` slice and asks the gateway who is signed in. Left out, nothing about sign-in is done.
   */
  readonly apis?: Readonly<Record<string, Api>>;
  /** `contract.maps` from the definition: what each map is for and the shape it gives. */
  readonly maps?: Readonly<Record<string, AnswerMap>>;
  /** The code of each map, by name. More can be registered later with `registerMap`. */
  readonly mappers?: Readonly<Record<string, Mapper>>;
  /**
   * The start of the names kept state is stored under, and of the channel tabs share state on. One per site, so two sites
   * on the same address do not mix. Defaults to `inregister`.
   */
  readonly keepAs?: string;
  /** How long the first ask about the visitor may go unanswered before the sign-in step may show. Default `SESSION_WAIT`. */
  readonly sessionWait?: number;
  /**
   * What the registry knows before anything loads: the owners, what each provides, the tiers and each page's lists.
   * Left out, every slice and action is one owner that is active from the start, with one warning and a report.
   */
  readonly plan?: Plan;
  /**
   * Follows a live key, so the backend can say a call's data changed. Runs `onSignal` with the key's value each time it
   * changes after the first. Returns the way to stop. See `followRegistry`. The value says which version the data has: with
   * no value handed on, every signal asks, also for a change the page has, and the console says so once.
   */
  readonly follow?: (key: string, onSignal: (value?: string) => void) => () => void;
  /**
   * A site's own streams, by call name, such as a GraphQL subscription (0098). Each says when there is a newer answer to
   * its call. For a call that reads. One about the visitor, or whose
   * token the gateway adds, takes only a stream the gateway holds: `gatewayStreams` (0159).
   */
  readonly live?: Readonly<Record<string, LiveCall>>;
  /** Each owner's code, loaded when the owner activates. From the generated `owners.ts`. */
  readonly modules?: Readonly<Record<string, () => Promise<unknown>>>;
  /** Where each owner's code is fetched from, so a page can warm it. */
  readonly chunks?: Readonly<Record<string, string>>;
  /** For tests and other hosts: the rules for when a page may activate things, how warming is done, and when it is idle. */
  readonly gate?: Gate;
  readonly warm?: ActivationOptions['warm'];
  readonly idle?: ActivationOptions['idle'];
  readonly now?: ActivationOptions['now'];
  /** Throw, as well as report, when something activates while a page is drawing. On by default under a test runner. */
  readonly throwOnDrawing?: boolean;
  /** Say each report on the console. */
  readonly debug?: boolean;
  /**
   * Where the page's address is read and written (0073). Left out, the window when there is one. A test or another host
   * gives its own.
   */
  readonly address?: AddressHost;
  /** The overlay stack whose history entries the address leaves alone. Left out, the document's own. */
  readonly overlays?: OverlayStack;
}

/** The code of a map: it turns a call's answer into the shape a block draws. It must not change the answer it is given. */
export type Mapper = (answer: unknown) => unknown;

/** What `run` is given. `origin` is left out when the action is run by code and not by a person at a page. */
export type RunRequest = Omit<ActionRequest, 'origin'> & {
  readonly origin?: Element;
  /**
   * Abort it to withdraw the call. Before the call is sent it is never sent; once sent, the signal goes to the client's
   * fetch. A request that others share goes on for them.
   */
  readonly signal?: AbortSignal;
  /**
   * Works `args` out again from the page as it is now, with what the event carried as it was. Asked when the run waited
   * to hear who the visitor is (0075). `undefined` when it cannot be done.
   */
  readonly again?: () => Readonly<Record<string, unknown>> | undefined;
};

/** The contract layer for plain web use. Pages reach the backend and shared state only through this. */
export interface ContractLayer {
  /** Shared state, as `contract.state` describes it. Holds only the slices of owners that are active. */
  readonly state: Store<ContractState>;
  /** What is known of a name, without activating anything. Safe while drawing. */
  ask(name: string): Answer;
  /** Takes a newer plan, such as the registry's live `plan` key. Active owners stay active; their code and slices come from the build. */
  setPlan(next: Plan): void;
  /**
   * Takes newer app state with its plan, such as the registry's `def:app` piece (`followDefinition`'s `onApp`). Each owner
   * is taken whole or not at all: one with code, or one whose actions name a call this site was not built with, keeps what
   * it has. Calls, APIs and maps never change. Needs a layer made with a plan.
   */
  setContract(contract: Pick<WebContract, 'state' | 'actions' | 'calls' | 'constraints' | 'apis'>, plan: Plan): void;
  /**
   * Reads the contract of a definition that is about to be drawn, as `ir-page` and `setContract` do. Where it has as a
   * visitor's what this build holds as public, the layer writes nothing more there, and does not make such a call or
   * run such an action, until a build. It only ever shuts.
   */
  heed(contract: Pick<WebContract, 'state' | 'actions' | 'calls' | 'apis'>): void;
  /** Has `heed` shut this call, so that nothing it ever answered is shown? */
  isShut(call: string): boolean;
  /** Activates the owner of a name, and answers. For events and effects only: refused while a page is drawing. */
  need(name: string, why: Reason): Promise<Answer>;
  /** The route's effect: activates the page's `activates` and warms its `warms` at idle. Waits while the page is prefetched or hidden. */
  enter(page: string): void;
  /** The site changed the query of the page it is on, without moving to another: read it again (0073). */
  addressChanged(): void;
  /** The owners active in this session, in the order they joined. It only grows. */
  active(): readonly string[];
  /** Runs `draw`. Activating anything meanwhile is refused and reported. The page drawer wraps its drawing in this. */
  whileDrawing<T>(draw: () => T): T;
  /** Hear each report: an activation, a warm, a fallback, a refused draw. Returns a function that stops the listening. */
  onReport(listener: (report: Report) => void): () => void;
  /**
   * The shared cache of backend answers: one entry for each call and input, the single source of truth for what the
   * backend said. UI state drives the input and never holds the answer. The first listener starts the fetch.
   */
  query(call: string, input?: unknown): QueryHandle;
  /**
   * Puts an answer the server fetched into the cache, so the first drawing in the browser shows what the server drew and the
   * call is not made twice (0088). A visitor's call is never taken. It is checked against what the call returns, as any answer is. Answers false when it does not fit.
   */
  prime(call: string, input: unknown, answer: unknown): boolean;
  /** Marks the cached answers of these reading calls old, and fetches again those someone is listening to. */
  invalidate(calls: readonly string[]): void;
  /** After the live connection came back: marks the entries of calls the backend can signal as old, since a signal may have been missed. */
  catchUp(): void;
  /** Fetches the data a page lists on its card, by the names the page gave. It reads through the cache, and turns each answer with its map. */
  load(page: WebPageCard): Promise<Readonly<Record<string, unknown>>>;
  /**
   * The same data, one answer for each name, so a page can draw each part as its call answers and the rest at once.
   * Each answer fails on its own, naming the call, and gives up after the call's `wait`. `ir-page` uses this.
   */
  loading(page: WebPageCard): Readonly<Record<string, Promise<unknown>>>;
  /**
   * Registers the code of a map the definition declares in `contract/maps.json`. Registering a name again with the same
   * code changes nothing; with other code, the first is kept and a warning is said. An undeclared name is refused.
   */
  registerMap(name: string, mapper: Mapper): void;
  /** Turns an answer with a registered map, and checks the result against the shape the map gives. Throws, naming the map, when it does not fit. */
  map(name: string, answer: unknown): unknown;
  /** Carries out a named action. Hand this to `renderPage` as `onAction`. */
  run(request: RunRequest): Promise<ActionOutcome>;
  /** Hear what became of each action. Returns a function that stops the listening. */
  onOutcome(listener: (outcome: ActionOutcome) => void): () => void;
  /**
   * The signed-in visitor (0060). `used` is false for a site with no sign-in, which then has no `visitor` slice and makes no
   * new request. The status is also in shared state, as `state.visitor.status`, for a page to read.
   */
  readonly visitor: Visitor;
  /** Stops keeping state and sharing it with other tabs. Call it when the app goes away. */
  close(): void;
}

export function createContractLayer(options: ContractLayerOptions): ContractLayer {
  const { calls = {}, maps = {} } = options;
  // The layer's own copies: `setContract` changes them in place, and every part of the layer reads these three.
  const actions: Record<string, Action> = { ...options.actions };
  const slices: Record<string, StateSlice> = { ...options.state };
  const heldConstraints: Record<string, Constraints[string]> = { ...options.constraints };
  for (const [name, live] of Object.entries(options.live ?? {})) {
    const call = Object.hasOwn(calls, name) ? calls[name] : undefined;
    if (call === undefined) throw new Error(`"live" names the call "${name}", which the contract does not have.`);
    if (!isRead(call)) throw new Error(`"live" names the call "${name}", which does not read. Only an answer that is shown can stay live.`);
    const named = call.backend.api;
    const api = named !== undefined && options.apis !== undefined && Object.hasOwn(options.apis, named) ? options.apis[named] : undefined;
    if (named !== undefined && api === undefined) throw new Error(`"live" names the call "${name}", whose API "${named}" the layer was not given. Give it "apis" from the contract, so it can see whose token the API takes.`);
    const byGateway = isGatewayStream(live);
    if (byGateway && api?.session === undefined) throw new Error(`"live" names the call "${name}" with a stream from the gateway, but the call does not go through the gateway. Open its stream from the page.`);
    if (call.visitor === true && api?.session === undefined) throw new Error(`"live" names the call "${name}", which is about the visitor. A stream could outlive them. Leave it out, and let the backend say the data changed with "changes" on the call.`);
    if (api?.session !== undefined && !byGateway) throw new Error(`"live" names the call "${name}", whose token only the gateway holds, so the page cannot open its stream. Have the gateway hold it, with "gatewayStreams", or let the backend say the data changed with "changes" on the call.`);
  }
  // The names were typed when the client was generated. Here each is checked against the contract's list before it is used.
  const given = options.client as AnyCall | undefined;
  // A call through the gateway that answers 401 means the visitor is signed out: the gateway already refreshed once (0060).
  let visitor: Visitor | undefined;
  /** Set once this layer has read from the backend: takes it off the page's list of layers that do (0148). */
  let leave: (() => void) | undefined;
  const client: AnyCall | undefined =
    given === undefined
      ? undefined
      : {
          ...(given.session === undefined ? {} : { session: () => (given.session as () => Promise<{ signedIn: boolean }>).call(given) }),
          ...(given.signOut === undefined ? {} : { signOut: () => (given.signOut as () => Promise<void>).call(given) }),
          async call(name, input, init) {
            const asked = ownValue(calls, name);
            if (asked !== undefined && isRead(asked)) leave ??= layerAsks({ keepAs, calls }, reason => said?.(reason));
            const mine = visitor?.isVisitorCall(name) === true;
            // A sign-in may have just happened: a visitor's call waits to hear who it would be made as.
            if (mine && visitor?.asking() === true) {
              const was = visitor.left();
              await visitor.settled();
              if (visitor.left() !== was) throw new Error('The visitor changed, so the call was not made.');
            }
            const turn = visitor?.turn();
            // A visitor's call is stopped when its visitor leaves.
            const leaves = mine ? visitor?.signal() : undefined;
            const signal = leaves === undefined ? init?.signal : init?.signal === undefined ? leaves : AbortSignal.any([init.signal, leaves]);
            try {
              return await given.call(name, input, signal === undefined ? init : { ...init, signal });
            } catch (error) {
              // A refusal of a call begun before a sign-in ended is the old session's: it signs no one out.
              if (isSignedOut(error) && visitor?.turn() === turn) visitor?.refused(name);
              throw error;
            }
          },
        };
  const isCallName = (name: string): boolean => client !== undefined && Object.hasOwn(calls, name);
  // Shared state lives here, above any one page, so it is the same whichever page is showing.
  // The store holds only the slices of owners that are active. Each slice is kept and shared across tabs as its owner says.
  const keepAs = options.keepAs ?? 'inregister';
  const held = createStore<ContractState>({});
  // While no one is signed in, no write reaches a slice marked as the visitor's: not an action, an owner, another tab,
  // storage or /live (0060). Every write goes through this one store, so this one guard holds for all of them.
  // A slice's `must` is held here too (0125): a write that does not fit keeps the old value, or the starting one as it joins.
  let refusedWrite: ((slice: string, constraint: string) => void) | undefined;
  const fitting = (before: ContractState, next: ContractState): ContractState => {
    let fitted = next;
    for (const { slice, refusals } of judgeSlices(slices, constraints, before, next)) {
      fitted = withStateAt(fitted, slice, stateAt(before, slice) ?? ownValue(slices, slice)?.initial);
      // A slice named inside this one is its own: what the write gave it stands.
      for (const inner of Object.keys(slices)) {
        const given = inner.startsWith(`${slice}.`) ? stateAt(next, inner) : undefined;
        if (given !== undefined) fitted = withStateAt(fitted, inner, given);
      }
      refusedWrite?.(slice, refusals[0]?.name ?? '');
    }
    return fitted;
  };
  // The visitor's guard has the last word, after the rules: no refusal may keep what a visitor who is gone left.
  const screen = (next: ContractState): ContractState => (visitor === undefined ? next : visitor.screen(next));
  // What a definition has shut until a build (see `heed`). Nothing is taken out of these.
  const shutPaths = new Set<string>();
  const shutCalls = new Set<string>();
  const shutActions = new Set<string>();
  /** A shut place keeps what it holds, nothing too. A slice still joins with what it kept while it was public, and still leaves. */
  const unwritten = (before: ContractState, next: ContractState): ContractState => {
    let kept = next;
    for (const path of shutPaths) {
      const was = stateAt(before, path);
      const is = stateAt(kept, path);
      if (is === undefined || was === is) continue;
      if (was !== undefined) kept = withStateAt(kept, path, was);
      else if (Object.keys(slices).some(name => path.startsWith(`${name}.`) && stateAt(before, name) !== undefined)) kept = withoutStateAt(kept, path);
    }
    return kept;
  };
  const state: typeof held = { get: held.get, subscribe: held.subscribe, set: next => held.set(screen(fitting(held.get(), screen(unwritten(held.get(), next))))) };
  // The layer's own clearing, at a sign-out or as a slice leaves, is held to no rule: a rule never keeps what is being
  // taken away. The visitor's guard still has its say.
  const clearing: typeof held = { get: held.get, subscribe: held.subscribe, set: next => held.set(screen(next)) };
  let plan = options.plan ?? fallbackPlan(options);
  /** The plan that says which owner each slice and action held here belongs to. `setPlan` does not change it. */
  let basis = plan;
  /** Goes up for an action each time it, or a slice it sets, is declared another way. */
  const declared = new Map<string, number>();
  const cache: Cache = createCache({ calls: () => calls, client, salt: () => plan.salt, mayHold: call => !shutCalls.has(call) && (visitor?.mayHold(call) ?? true), closed: call => (shutCalls.has(call) ? `The call "${call}" is the visitor's in the registry, so it is not made until a build.` : undefined), ...(options.follow === undefined ? {} : { follow: options.follow, bare: () => signalsAreBare(reason => said?.(reason)) }), ...(options.live === undefined ? {} : { live: options.live }) });
  // Days an `open-day` takes from a call are read from the cache as it is judged (0125).
  const constraints = withCalledDays(heldConstraints, cache);
  // Made before any owner activates, so its guard holds for the first write too: a kept visitor slice is never put in the
  // store, nor written over in storage, before the gateway says who is signed in.
  visitor = createVisitor({ apis: options.apis, calls, slices, store: state, clearing, cache: () => cache, begun: () => cache.fetches(), client, keepAs, ...(options.sessionWait === undefined ? {} : { wait: options.sessionWait }) });
  // The overlay stack is made first, so it hears each pop before the address does and can say which were its own.
  const overlays = options.overlays ?? (typeof document === 'undefined' ? undefined : overlayStack());
  let said: ((reason: string) => void) | undefined;
  const address = createAddressKeeper({
    host: options.address ?? (typeof window === 'undefined' || typeof window.history?.replaceState !== 'function' ? undefined : window),
    slices,
    store: state,
    constraints,
    plan: () => plan,
    ...(overlays === undefined ? {} : { overlays }),
    report: reason => said?.(reason),
  });
  const activation = createActivation({
    joining: address.joining,
    plan,
    slices,
    clearing,
    constraints,
    actions,
    store: state,
    keepAs,
    mayKeep: name => visitor?.mayKeep(name) ?? true,
    // `undefined` is a visitor's slice with no one to name, which is not the same as `null`, anyone's.
    tag: name => (visitor === undefined ? null : visitor.tag(name)),
    ...(options.modules === undefined ? {} : { modules: options.modules }),
    ...(options.chunks === undefined ? {} : { chunks: options.chunks }),
    ...(options.gate === undefined ? {} : { gate: options.gate }),
    ...(options.warm === undefined ? {} : { warm: options.warm }),
    ...(options.idle === undefined ? {} : { idle: options.idle }),
    ...(options.now === undefined ? {} : { now: options.now }),
    ...(options.throwOnDrawing === undefined ? {} : { throwOnDrawing: options.throwOnDrawing }),
    ...(options.debug === undefined ? {} : { debug: options.debug }),
    runAction: (action, args) => run({ action, args }),
  });
  said = reason => {
    activation.report({ kind: 'fallback', reason });
    console.warn(`InRegisterAi: ${reason}`);
  };
  refusedWrite = (slice, constraint) => {
    const what = `wrote "${slice}" with a value that does not meet "${constraint}", so it was not taken`;
    activation.report({ kind: 'refused', owner: ownerOfName(plan.names, slice) ?? slice, what });
    console.warn(`InRegisterAi: something ${what}.`);
  };
  const signIn = visitor;
  // Who is signed in is asked once, as the layer starts: an effect, never while drawing. A public site asks nothing.
  if (signIn.used) queueMicrotask(signIn.start);
  if (options.plan === undefined) {
    const reason = 'The layer was given no plan, so every owner of state is active from the start.';
    activation.report({ kind: 'fallback', reason });
    if (typeof console !== 'undefined') console.warn(`InRegisterAi: ${reason}`);
  }
  // A layer made without them judges nothing by them, so it says so before anything is asked (0125).
  const ungiven = Object.keys(constraintsOf([...Object.values(slices), ...Object.values(actions)], constraints)).filter(name => !Object.hasOwn(constraints, name));
  if (ungiven.length > 0) {
    const reason = `The "must" of this contract names constraints the layer was not given: ${ungiven.map(name => `"${name}"`).join(', ')}. They are not judged. Give createContractLayer "constraints: definition.contract.constraints".`;
    activation.report({ kind: 'fallback', reason });
    if (typeof console !== 'undefined') console.warn(`InRegisterAi: ${reason}`);
  }
  const listeners = new Set<(outcome: ActionOutcome) => void>();
  /** The number of the latest call of each action, so an answer that comes late can be told from the newest one. */
  const turns = new Map<string, number>();

  /** What has been said about owners kept as built, so each is said once. */
  const spoken = new Set<string>();
  /** The contracts already read by `heed`, so a redraw costs nothing. */
  let heeded = new WeakSet<object>();

  /** An action that was asked for and not done is always said on the console: it never stops in silence. */
  function say(outcome: ActionOutcome, byConstraint: boolean): void {
    let why: string;
    if (outcome.status === 'invalid') why = `the field "${outcome.field}" is not valid (${outcome.reason || 'no reason given'}), so no call was made${byConstraint ? '' : ". A value given in the action's args is sent as it is, even when empty"}`;
    else if (outcome.status === 'failed') why = outcome.error.message;
    else if (outcome.status === 'error') why = outcome.reason;
    else if (outcome.status === 'timeout') why = `its owner did not activate within ${outcome.waited} ms`;
    else if (outcome.status === 'unknown') why = 'there is no action by that name, or the layer has no client for its call';
    else return;
    if (typeof console !== 'undefined') console.warn(`InRegisterAi: the action "${outcome.action}" was not done: ${why.replace(/\.$/, '')}.`);
  }

  /** `byConstraint` says an `invalid` outcome is a constraint's refusal, and not an empty field the call needs. */
  function tell(outcome: ActionOutcome, byConstraint = false): ActionOutcome {
    say(outcome, byConstraint);
    for (const listener of listeners) listener(outcome);
    return outcome;
  }

  /** The one slot of each action that is waiting for a cold owner. A newer run of the action takes it. */
  const slots = new Map<string, (outcome: 'superseded') => void>();
  const now = options.now ?? Date.now;

  /** Waits for the owner of a cold action: the slot, the owner's wait and the caller's signal decide how it ends. */
  async function waitForOwner(action: string, signal: AbortSignal | undefined): Promise<'ready' | 'superseded' | 'withdrawn' | { timeout: number } | { error: string }> {
    slots.get(action)?.('superseded');
    const owner = ownerOfName(plan.names, action);
    const wait = (owner === undefined ? undefined : ownValue(plan.owners, owner)?.wait) ?? 5000;
    const started = now();
    tell({ action, status: 'pending' });
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopAbort: (() => void) | undefined;
    let settle: (() => void) | undefined;
    try {
      return await new Promise(resolve => {
        settle = (): void => resolve('superseded');
        slots.set(action, settle);
        timer = setTimeout(() => resolve({ timeout: now() - started }), wait);
        if (signal !== undefined) {
          const abort = (): void => resolve('withdrawn');
          if (signal.aborted) abort();
          signal.addEventListener('abort', abort, { once: true });
          stopAbort = () => signal.removeEventListener('abort', abort);
        }
        void activation.ensure(action, action).then(ready => resolve(ready === 'ready' ? 'ready' : ready === 'absent' ? { error: 'there is no such action' } : ready));
      });
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      stopAbort?.();
      if (slots.get(action) === settle) slots.delete(action);
    }
  }

  /** The values an action hands another it runs: a literal, or a bind to what it was given or what its call gave back. */
  function withValues(given: Readonly<Record<string, unknown>> | undefined, sources: { args: Readonly<Record<string, unknown>>; result?: unknown }): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(given ?? {})) {
      out[name] = stateAt(applySets({}, { v: value }, sources), 'v');
    }
    return out;
  }

  /**
   * As `attempt`, and whatever it throws is an outcome too, so a caller and the console both hear of it.
   * `after` is given for an action another one runs: when that one's change was made (0148).
   */
  async function run(request: RunRequest, since = visitor?.left() ?? 0, after?: Changed): Promise<ActionOutcome> {
    try {
      return await attempt(request, since, after);
    } catch (error) {
      return tell({ action: request.action, status: 'failed', error: error instanceof Error ? error : new Error(String(error)) });
    }
  }

  /** Why an action is not done until a build, or undefined. */
  function shut(action: string, known: Action): string | undefined {
    const writes = writtenPaths(known);
    const touches = shutActions.has(action) || (known.call !== undefined && shutCalls.has(known.call)) || writes.some(path => [...shutPaths].some(one => reaches(path, one)));
    return touches ? 'what it keeps or asks for is private in the registry and public in this build, so it is not done until a build' : undefined;
  }

  function heed(offered: Pick<WebContract, 'state' | 'actions' | 'calls' | 'apis'>): void {
    if (heeded.has(offered)) return;
    heeded.add(offered);
    const found = shutBy(
      { state: slices, actions, calls, signIn: visitor?.used === true, isVisitorCall: name => visitor?.isVisitorCall(name) === true, isOfferedVisitorCall: (name, from) => isVisitorIn(from.calls, from.apis ?? options.apis, name) },
      offered,
    );
    const newly = (into: Set<string>, names: readonly string[], line: (name: string) => string): string[] => {
      const added = names.filter(name => !into.has(name));
      for (const name of added) {
        into.add(name);
        const reason = line(name);
        activation.report({ kind: 'fallback', reason });
        console.warn(`InRegisterAi: ${reason}`);
      }
      return added;
    };
    newly(shutPaths, found.paths, name => `The registry has "${name}" as the visitor's, and this build holds it as public, so nothing more is written to it until a build.`);
    newly(shutActions, found.actions, name => `The action "${name}" writes to public state or the address in this build what the registry's does not, so it is not done until a build.`);
    const unmade = newly(shutCalls, found.calls, name => `The registry has the call "${name}" as the visitor's, and this build makes it as public, so it is not made until a build.`);
    // An answer already held was held as public. It goes, and whoever listens is told why there is no other.
    if (unmade.length > 0) {
      cache.forget(unmade);
      cache.invalidate(unmade);
    }
  }

  async function attempt(request: RunRequest, since: number, after: Changed | undefined): Promise<ActionOutcome> {
    const { action, origin, signal } = request;
    let { args } = request;
    let known = ownValue(actions, action);
    if (known === undefined) return tell({ action, status: 'unknown' });
    const closed = shut(action, known);
    if (closed !== undefined) return tell({ action, status: 'error', reason: closed });
    if (activation.refuseWhileDrawing(action)) return tell({ action, status: 'error', reason: 'asked while a page was drawing' });
    const aborted = (): boolean => signal?.aborted === true;
    if (aborted()) return tell(withdrawn(action));
    // What one visitor began is never carried on as another: looked at again after every wait (0075).
    const changed = (): boolean => (visitor?.left() ?? 0) !== since;
    const stopped = (): ActionOutcome => tell({ action, status: 'failed', error: new Error(`The visitor changed while "${action}" was on its way, so it was not done.`) });
    if (changed()) return stopped();
    // What is the visitor's waits to hear who they are, so a press made while the page loads is not lost (0075).
    if (visitor !== undefined && (visitor.writes(writtenPaths(known)) || (known.call !== undefined && visitor.isVisitorCall(known.call)))) {
      const held = visitor.status() === 'unknown';
      if (held || visitor.asking()) await visitor.settled();
      // After the wait, the page draws what came back before anything is read from it.
      if (held) await new Promise(done => setTimeout(done, 0));
      if (aborted()) return tell(withdrawn(action));
      if (changed()) return stopped();
      if (visitor.status() !== 'signed-in') return tell({ action, status: 'failed', error: new Error(`No visitor is signed in, so "${action}" was not done.`) });
      // What was worked out before the wait may have been read from a visitor's slice while it still held its start.
      if (held && visitor.keeps() && (request.again !== undefined || Object.keys(args).length > 0)) {
        const fresh = request.again?.();
        if (fresh === undefined) return tell({ action, status: 'failed', error: new Error(`Sign-in was still being checked when "${action}" was asked, so it was not done. Try again.`) });
        args = fresh;
      }
    }
    // An action whose owner is cold activates it first. The state it sets is the owner's own, so it is there to set.
    if (!activation.isActive(action)) {
      const started = now();
      const ready = await waitForOwner(action, signal);
      if (ready === 'superseded') return tell(superseded(action));
      if (ready === 'withdrawn') return tell(withdrawn(action));
      if (ready !== 'ready') {
        if ('timeout' in ready) {
          activation.report({ kind: 'call', action, outcome: 'timeout', waited: ready.timeout });
          return tell({ action, status: 'timeout', waited: now() - started });
        }
        return tell({ action, status: 'error', reason: ready.error });
      }
      // Aborted while the owner was activating, in the same moment it became ready.
      if (aborted()) return tell(withdrawn(action));
      if (changed()) return stopped();
    }
    // It may have been declared anew while this waited.
    known = ownValue(actions, action);
    if (known === undefined) return tell({ action, status: 'unknown' });
    // A definition may have shut it while this waited.
    const shutSince = shut(action, known);
    if (shutSince !== undefined) return tell({ action, status: 'error', reason: shutSince });

    const sends = known.call;
    if (sends !== undefined && (client === undefined || !isCallName(sends))) return tell({ action, status: 'unknown' });
    // A field the call needs must be filled on the page, unless the action's args give it: an empty string there is a value.
    const needed = sends === undefined ? [] : (ownValue(calls, sends)?.takes?.required ?? []).filter(name => ownValue(args, name) === undefined);
    // What the action says its inputs must be is judged before its call and its `sets` (0125).
    const judged = judgeInputs({ must: known.must, constraints, origin: sends === undefined && known.must === undefined ? undefined : origin, needed, args, messageFor: request.messageFor, until: visitor?.signal() });
    if ('reason' in judged) return tell({ action, status: 'invalid', field: judged.field, reason: judged.reason }, judged.byConstraint);
    const { fields } = judged;
    // Read now, with the fields. The call is all that is ever handed them (0158).
    const files = sends === undefined || origin === undefined ? {} : chosenFiles(origin, ownValue(calls, sends)?.takes);

    // Which state an action changes is written in the definition, as `sets`. Nothing about any one action is written here.
    if (known.call === undefined) {
      // An action sets all its values or none (0125).
      const next = applySets(state.get(), known.sets, { args });
      const unfit = judgeSlices(slices, constraints, state.get(), next)[0]?.refusals[0];
      if (unfit !== undefined) {
        if (origin !== undefined) showRefusal(origin, unfit, request.messageFor, visitor?.signal());
        return tell({ action, status: 'invalid', field: unfit.field, reason: reasonOf(unfit, request.messageFor) }, true);
      }
      // What a page asks because of the new state is asked after the change, so it is not asked again for it (0148).
      const asOf = after ?? { begun: cache.fetches() };
      state.set(next);
      markOld(known, asOf);
      if (after === undefined) void runAfter(known, args, undefined, signal, since, asOf);
      return tell({ action, status: 'done', result: undefined });
    }

    // Calls of one action can finish in another order than they began. Only the latest call may set state.
    const turn = (turns.get(action) ?? 0) + 1;
    turns.set(action, turn);
    if (!(visitor?.mayHold(known.call) ?? true)) return tell({ action, status: 'failed', error: new Error('No visitor is signed in.') });
    const asDeclared = declared.get(action);
    /** Makes the edits of `before` or `failed` (0211): all of them, or none when a slice would not be as it must. */
    const edit = (writes: Action['sets']): void => {
      if (writes === undefined || changed()) return;
      const next = applySets(state.get(), writes, { args });
      if (judgeSlices(slices, constraints, state.get(), next)[0]?.refusals[0] === undefined) state.set(next);
    };
    edit(known.before);
    const sending = known;
    const failed = (error: Error): ActionOutcome => {
      edit(sending.failed);
      return tell({ action, status: 'failed', error });
    };
    try {
      const input = { ...fields, ...files, ...args };
      const asks = ownValue(calls, known.call);
      const reads = asks !== undefined && isRead(asks);
      const sent = cache.fetches();
      // A read is one question however it is asked, so it goes through the cache and shares a request. A write is sent each
      // time, and never through the cache: two presses may be two orders (0148).
      const result = reads ? await cache.ask(known.call, input, signal) : await (client as AnyCall).call(known.call, input, signal === undefined ? undefined : { signal });
      // The change is made by now, so what is asked from here on has it.
      const versions = reads ? undefined : versionsIn(result, known.version);
      const asOf: Changed = { begun: cache.fetches(), ...(reads ? { answered: { call: known.call, input } } : {}), ...(versions === undefined ? {} : { made: { versions, sent } }) };
      // A visitor who was here and left makes this the old visitor's answer: nothing of it is set or run (0060, 0075).
      // Finding that no one was ever signed in changes no one.
      if (changed()) return tell({ action, status: 'failed', error: new Error('The visitor signed out while the call was on its way.') });
      // A success with no body arrives as an empty answer. When the call promises more, nothing is set from what is missing.
      const promised = ownValue(calls, known.call)?.returns;
      if (promised !== undefined && isEmptyAnswer(result)) {
        const missing = validate(result, promised, known.call);
        if (missing.length > 0) return failed(new Error(`The answer of "${known.call}" is empty, which does not fit what the call returns: ${missing.slice(0, 3).join('; ')}.`));
      }
      // Its action or a slice it sets was declared anew while it was on its way: the call was made, and sets nothing.
      if (declared.get(action) !== asDeclared) {
        markOld(known, asOf);
        return tell({ action, status: 'done', result });
      }
      // State changes only once the call has worked, and only if no newer call of this action has begun since.
      // With edits made before the call, each press has its own item, so an older one's edits are still made (0211).
      const latest = turns.get(action) === turn;
      if (latest || known.before !== undefined) {
        const writes = latest ? known.sets : Object.fromEntries(Object.entries(known.sets ?? {}).filter(([, value]) => isListEdit(value)));
        const next = applySets(state.get(), writes, { args, result });
        const unfit = judgeSlices(slices, constraints, state.get(), next)[0]?.refusals[0];
        if (unfit !== undefined) {
          // The call was made, so what it changed is marked old, and none of what it gave is set.
          markOld(known, asOf);
          return failed(new Error(`The answer of "${known.call}" does not meet "${unfit.name}" on "${unfit.field}", so nothing was set.`));
        }
        state.set(next);
      }
      // The answers this action made old are marked so, and fetched again where someone is listening.
      markOld(known, asOf);
      if (after === undefined) void runAfter(known, args, result, signal, since, asOf);
      return tell({ action, status: 'done', result });
    } catch (error) {
      // An abort after the call was sent is the caller's own withdrawal, not a failure.
      if (aborted()) {
        edit(sending.failed);
        return tell(withdrawn(action));
      }
      if (changed()) return stopped();
      return failed(error instanceof Error ? error : new Error(String(error)));
    }
  }

  /** The answers this action made old. What was asked after its change, what it just read, and what has the versions it made, are new already (0148). */
  function markOld(known: Action, asOf: Changed): void {
    cache.invalidate(known.invalidates ?? [], undefined, asOf.begun, asOf.answered, asOf.made);
  }

  function superseded(action: string): ActionOutcome {
    activation.report({ kind: 'call', action, outcome: 'superseded', waited: 0 });
    return { action, status: 'superseded' };
  }

  function withdrawn(action: string): ActionOutcome {
    activation.report({ kind: 'call', action, outcome: 'withdrawn', waited: 0 });
    return { action, status: 'withdrawn' };
  }

  /** After an action's own state and call have worked, it runs the other owners' actions it names. Each one tells its own outcome, and runs nothing further (IR627). */
  async function runAfter(known: Action, args: Readonly<Record<string, unknown>>, result: unknown, signal: AbortSignal | undefined, since: number, asOf: Changed): Promise<void> {
    for (const next of known.runs ?? []) {
      await run({ action: next.action, args: withValues(next.with, { args, ...(result === undefined ? {} : { result }) }), ...(signal === undefined ? {} : { signal }) }, since, asOf);
    }
  }

  // Maps are asked for by name: the definition declares them, the site registers their code.
  const mappers = new Map<string, Mapper>();
  /** The same answer turned by the same map gives the same object, so a block is not drawn again for nothing. */
  const turned = new Map<string, WeakMap<object, unknown>>();

  function registerMap(name: string, mapper: Mapper): void {
    if (!Object.hasOwn(maps, name)) throw new Error(`There is no map named "${name}" in contract/maps.json. Declare it there first, with the call it is for and the shape it gives.`);
    const before = mappers.get(name);
    if (before === mapper) return;
    if (before !== undefined) {
      if (typeof console !== 'undefined') console.warn(`InRegisterAi: the map "${name}" was registered again with other code. The first is kept.`);
      return;
    }
    mappers.set(name, mapper);
  }
  for (const [name, mapper] of Object.entries(options.mappers ?? {})) registerMap(name, mapper);

  function map(name: string, answer: unknown): unknown {
    const declared = Object.hasOwn(maps, name) ? maps[name] : undefined;
    const mapper = mappers.get(name);
    if (declared === undefined) throw new Error(`There is no map named "${name}" in contract/maps.json.`);
    if (mapper === undefined) throw new Error(`The map "${name}" is declared but its code was not registered. Give it to the contract layer as "mappers", or with registerMap.`);
    const kept = typeof answer === 'object' && answer !== null ? turned.get(name)?.get(answer) : undefined;
    if (kept !== undefined) return kept;
    const value = mapper(answer);
    // What the map gives is checked against what it says it gives, so a block never draws a shape it did not ask for.
    const issues = validate(value, declared.shape, name);
    if (issues.length > 0) throw new Error(`The map "${name}" gave something that does not fit its shape: ${issues.slice(0, 3).join('; ')}.`);
    if (typeof answer === 'object' && answer !== null) {
      let byAnswer = turned.get(name);
      if (byAnswer === undefined) turned.set(name, (byAnswer = new WeakMap()));
      byAnswer.set(answer, value);
    }
    return value;
  }

  function loading(page: WebPageCard): Readonly<Record<string, Promise<unknown>>> {
    return Object.fromEntries(
      Object.entries(page.data ?? {}).map(([name, item]) => [
        name,
        (async (): Promise<unknown> => {
          if (client === undefined || !isCallName(item.call)) throw new Error(`The page "${page.name}" asks for a call the contract does not have: "${item.call}".`);
          // The cache gives up on a call after its `wait`, so no part of a page waits for ever.
          const asked = inputOf(item.input, state.get());
          if (asked === undefined) throw new Error(`The page "${page.name}" asks for "${item.call}" with state that is not there.`);
          const since = signIn.left();
          const answer = await cache.read(item.call, asked.input);
          // An answer to hand, or on its way, when its visitor left is not given to whoever reads it after.
          if (signIn.used && signIn.theirs(item) && signIn.left() !== since) throw new Error(`The visitor changed, so the answer of "${item.call}" is not given.`);
          return item.map === undefined ? answer : map(item.map, answer);
        })(),
      ]),
    );
  }

  async function load(page: WebPageCard): Promise<Readonly<Record<string, unknown>>> {
    const since = signIn.left();
    const each = loading(page);
    const answers = Object.fromEntries(await Promise.all(Object.entries(each).map(async ([name, answer]): Promise<[string, unknown]> => [name, await answer])));
    // One that came in time is still theirs when they left while another was on its way.
    if (signIn.used && signIn.left() !== since && Object.values(page.data ?? {}).some(signIn.theirs)) throw new Error(`The visitor changed, so the answers of the page "${page.name}" are not given.`);
    return answers;
  }

  return {
    state,
    load,
    loading,
    registerMap,
    map,
    run: request => run(request),
    query: cache.query,
    // A visitor's answer from elsewhere is not kept: nothing says who it was drawn for, so it is asked for here (0088).
    prime: (call, input, answer) => !signIn.isVisitorCall(call) && cache.prime(call, input, answer),
    invalidate: calls => cache.invalidate(calls),
    catchUp: () => cache.catchUp(),
    ask: name => (signIn.used && name === VISITOR_SLICE ? { status: 'ready', value: stateAt(state.get(), VISITOR_SLICE) } : activation.ask(name)),
    visitor: signIn,
    setPlan(next) {
      const saltChanged = next.salt !== plan.salt;
      plan = next;
      activation.setPlan(next);
      // A new salt means new entry hashes: the old keys will never be signalled again.
      if (saltChanged) cache.rewatch();
    },
    setContract(contract, next) {
      if (options.plan === undefined) {
        said?.('App state from the registry is not taken: this layer was made with no plan, so it cannot tell which owner holds what.');
        return;
      }
      const taken = takeContract({ state: slices, actions, constraints: heldConstraints, calls, plan: basis, hasCode: owner => ownValue(basis.owners, owner)?.hasCode === true || ownValue(options.modules, owner) !== undefined, isVisitorCall: name => visitor?.isVisitorCall(name) === true }, contract, next);
      // What a slice or an action must be is part of how it is declared, so a changed constraint changes all that name it.
      const heldAs = (one: StateSlice | Action | undefined): string => stableText([one, constraintsOf([one], heldConstraints)]);
      const takenAs = (one: StateSlice | Action | undefined): string => stableText([one, constraintsOf([one], taken.constraints)]);
      const before: [string, StateSlice][] = Object.entries(slices).filter(([name, slice]) => !Object.hasOwn(taken.state, name) || heldAs(slice) !== takenAs(taken.state[name]));
      const touched = new Set(before.map(([name]) => name));
      for (const name of new Set([...Object.keys(actions), ...Object.keys(taken.actions)])) {
        const was = ownValue(actions, name);
        const is = ownValue(taken.actions, name);
        const sets = [was, is].flatMap(one => (one === undefined ? [] : writtenPaths(one)));
        if (heldAs(was) !== takenAs(is) || sets.some(path => touched.has(sliceOfPath(slices, path)?.slice ?? ''))) declared.set(name, (declared.get(name) ?? 0) + 1);
      }
      const saltChanged = next.salt !== plan.salt;
      const added = new Set(Object.keys(taken.state).filter(name => !Object.hasOwn(slices, name)));
      replace(slices, taken.state);
      replace(actions, taken.actions);
      replace(heldConstraints, taken.constraints);
      plan = basis = taken.plan;
      for (const [owner, reason] of taken.refused) {
        if (spoken.has(reason)) continue;
        spoken.add(reason);
        activation.report({ kind: 'fallback', reason });
        console.warn(`InRegisterAi: ${reason}`);
      }
      activation.update(taken.plan, Object.fromEntries(before), added, [...taken.refused.keys()]);
      if (saltChanged) cache.rewatch();
      // What was not taken may still say what is a visitor's. This layer holds other things now, so each contract is read anew.
      heeded = new WeakSet();
      heed(contract);
    },
    heed,
    isShut: call => shutCalls.has(call),
    need: activation.need,
    // The page is bound first, so a slice that joins as its owner activates reads this page's address.
    enter(page) {
      if (activation.refuseWhileDrawing(page)) return;
      address.enter(page);
      activation.enter(page);
    },
    addressChanged: address.changed,
    active: activation.active,
    whileDrawing: activation.whileDrawing,
    onReport: activation.onReport,
    close() {
      leave?.();
      // It is not counted again for a call made after this.
      leave = () => undefined;
      address.close();
      cache.close();
      activation.close();
      signIn.close();
    },
    onOutcome(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Makes one record hold what another does, in place, so those who were given it see the change. */
function replace<T>(held: Record<string, T>, next: Readonly<Record<string, T>>): void {
  for (const name of Object.keys(held)) if (!Object.hasOwn(next, name)) delete held[name];
  for (const [name, value] of Object.entries(next)) setOwn(held, name, value);
}

/** With no plan, every slice and action is one owner, active from the start: slower to settle, never stuck. */
function fallbackPlan(options: ContractLayerOptions): Plan {
  const slices = Object.keys(options.state);
  const provides = [...slices, ...Object.keys(options.actions)];
  return {
    owners: { app: { provides, slices, hasCode: false, wait: 5000 } },
    names: Object.fromEntries(provides.map(name => [name, 'app'])),
    always: ['app'],
    pages: {},
  };
}
