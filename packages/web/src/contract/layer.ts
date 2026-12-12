import type { Action, Call, StateSlice } from '@inregister/definition';
import type { Plan } from '@inregister/definition/plan';
import type { WebPageCard } from '../definition.ts';
import type { ActionRequest } from '../render/render-page.ts';
import { collectFields } from './fields.ts';
import { createActivation } from './activation.ts';
import type { ActivationOptions, Answer, Gate, Reason, Report } from './activation.ts';
import { applySets, createStore } from './store.ts';
import type { ContractState, Store } from './store.ts';

/**
 * The one doorway to the backend, as the layer uses it. The client the generator writes fits this.
 * The names it may be asked for are the calls in the definition's contract.
 */
export interface ContractClient {
  call(name: never, input?: never): Promise<unknown>;
}

/** The same client, as the layer calls it once a name has been checked against the contract's own list. */
interface AnyCall {
  call(name: string, input?: unknown): Promise<unknown>;
}

/** What became of an action that was asked for. */
export type ActionOutcome =
  | { readonly action: string; readonly status: 'done'; readonly result: unknown }
  | { readonly action: string; readonly status: 'invalid' }
  | { readonly action: string; readonly status: 'failed'; readonly error: Error }
  | { readonly action: string; readonly status: 'unknown' }
  /** The action's owner could not be activated, so nothing was done. */
  | { readonly action: string; readonly status: 'error'; readonly reason: string };

export interface ContractLayerOptions {
  /** The generated client, from `createClient`. Leave it out for an app with no backend calls, where actions only change shared state. */
  readonly client?: ContractClient;
  /** `contract.state` from the definition. */
  readonly state: Readonly<Record<string, StateSlice>>;
  /** `contract.actions` from the definition. */
  readonly actions: Readonly<Record<string, Action>>;
  /** `contract.calls` from the definition. Used to know which calls exist, and which fields each must be given. */
  readonly calls?: Readonly<Record<string, Call>>;
  /**
   * The start of the names kept state is stored under, and of the channel tabs share state on. One per site, so two sites
   * on the same address do not mix. Defaults to `inregister`.
   */
  readonly keepAs?: string;
  /**
   * What the registry knows before anything loads: the owners, what each provides, the tiers and each page's lists.
   * Left out, every slice and action is one owner that is active from the start, with one warning and a report.
   */
  readonly plan?: Plan;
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
}

/** What `run` is given. `origin` is left out when the action is run by code and not by a person at a page. */
export type RunRequest = Omit<ActionRequest, 'origin'> & { readonly origin?: Element };

/** The contract layer for plain web use. Pages reach the backend and shared state only through this. */
export interface ContractLayer {
  /** Shared state, as `contract.state` describes it. Holds only the slices of owners that are active. */
  readonly state: Store<ContractState>;
  /** What is known of a name, without activating anything. Safe while drawing. */
  ask(name: string): Answer;
  /** Activates the owner of a name, and answers. For events and effects only: refused while a page is drawing. */
  need(name: string, why: Reason): Promise<Answer>;
  /** The route's effect: activates the page's `activates` and warms its `warms` at idle. Waits while the page is prefetched or hidden. */
  enter(page: string): void;
  /** The owners active in this session, in the order they joined. It only grows. */
  active(): readonly string[];
  /** Runs `draw`. Activating anything meanwhile is refused and reported. The page drawer wraps its drawing in this. */
  whileDrawing<T>(draw: () => T): T;
  /** Hear each report: an activation, a warm, a fallback, a refused draw. Returns a function that stops the listening. */
  onReport(listener: (report: Report) => void): () => void;
  /** Fetches the data a page lists on its card, by the names the page gave. */
  load(page: WebPageCard): Promise<Readonly<Record<string, unknown>>>;
  /** Carries out a named action. Hand this to `renderPage` as `onAction`. */
  run(request: RunRequest): Promise<ActionOutcome>;
  /** Hear what became of each action. Returns a function that stops the listening. */
  onOutcome(listener: (outcome: ActionOutcome) => void): () => void;
  /** Stops keeping state and sharing it with other tabs. Call it when the app goes away. */
  close(): void;
}

export function createContractLayer(options: ContractLayerOptions): ContractLayer {
  const { actions, calls = {} } = options;
  // The names were typed when the client was generated. Here each is checked against the contract's list before it is used.
  const client = options.client as AnyCall | undefined;
  const isCallName = (name: string): boolean => client !== undefined && Object.hasOwn(calls, name);
  // Shared state lives here, above any one page, so it is the same whichever page is showing.
  // The store holds only the slices of owners that are active. Each slice is kept and shared across tabs as its owner says.
  const keepAs = options.keepAs ?? 'inregister';
  const state = createStore<ContractState>({});
  const plan = options.plan ?? fallbackPlan(options);
  const activation = createActivation({
    plan,
    slices: options.state,
    store: state,
    keepAs,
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
  if (options.plan === undefined) {
    const reason = 'The layer was given no plan, so every owner of state is active from the start.';
    activation.report({ kind: 'fallback', reason });
    if (typeof console !== 'undefined') console.warn(`InRegisterAi: ${reason}`);
  }
  const listeners = new Set<(outcome: ActionOutcome) => void>();
  /** The number of the latest call of each action, so an answer that comes late can be told from the newest one. */
  const turns = new Map<string, number>();

  function tell(outcome: ActionOutcome): ActionOutcome {
    for (const listener of listeners) listener(outcome);
    return outcome;
  }

  async function run(request: RunRequest): Promise<ActionOutcome> {
    const { action, args, origin } = request;
    const known = actions[action];
    if (known === undefined) return tell({ action, status: 'unknown' });
    // An action whose owner is cold activates it first. The state it sets is the owner's own, so it is there to set.
    if (!activation.isActive(action)) {
      const ready = await activation.ensure(action, action);
      if (typeof ready === 'object') return tell({ action, status: 'error', reason: ready.error });
      if (ready === 'absent') return tell({ action, status: 'unknown' });
    }

    // Which state an action changes is written in the definition, as `sets`. Nothing about any one action is written here.
    if (known.call === undefined) {
      state.set(applySets(state.get(), known.sets, { args }));
      return tell({ action, status: 'done', result: undefined });
    }

    if (client === undefined || !isCallName(known.call)) return tell({ action, status: 'unknown' });
    const fields = origin === undefined ? {} : collectFields(origin, calls[known.call]?.takes?.required ?? []);
    if (fields === undefined) return tell({ action, status: 'invalid' });
    // Calls of one action can finish in another order than they began. Only the latest call may set state.
    const turn = (turns.get(action) ?? 0) + 1;
    turns.set(action, turn);
    try {
      const result = await client.call(known.call, { ...fields, ...args });
      // State changes only once the call has worked, and only if no newer call of this action has begun since.
      if (turns.get(action) === turn) state.set(applySets(state.get(), known.sets, { args, result }));
      return tell({ action, status: 'done', result });
    } catch (error) {
      return tell({ action, status: 'failed', error: error instanceof Error ? error : new Error(String(error)) });
    }
  }

  async function load(page: WebPageCard): Promise<Readonly<Record<string, unknown>>> {
    const wanted = Object.entries(page.data ?? {});
    const answers = await Promise.all(
      wanted.map(async ([name, { call }]): Promise<[string, unknown]> => {
        if (client === undefined || !isCallName(call)) throw new Error(`The page "${page.name}" asks for a call the contract does not have: "${call}".`);
        return [name, await client.call(call)];
      }),
    );
    return Object.fromEntries(answers);
  }

  return {
    state,
    load,
    run,
    ask: activation.ask,
    need: activation.need,
    enter: activation.enter,
    active: activation.active,
    whileDrawing: activation.whileDrawing,
    onReport: activation.onReport,
    close: activation.close,
    onOutcome(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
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
