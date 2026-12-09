import type { Action, Call, StateSlice } from '@inregister/definition';
import type { WebPageCard } from '../definition.ts';
import type { ActionRequest } from '../render/render-page.ts';
import { collectFields } from './fields.ts';
import { applySets, createStore, initialState } from './store.ts';
import type { ContractState, Store } from './store.ts';
import { keepAndShare, readKept } from './keep.ts';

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
  | { readonly action: string; readonly status: 'unknown' };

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
}

/** The contract layer for plain web use. Pages reach the backend and shared state only through this. */
export interface ContractLayer {
  /** Shared state, as `contract.state` describes it. */
  readonly state: Store<ContractState>;
  /** Fetches the data a page lists on its card, by the names the page gave. */
  load(page: WebPageCard): Promise<Readonly<Record<string, unknown>>>;
  /** Carries out a named action. Hand this to `renderPage` as `onAction`. */
  run(request: ActionRequest): Promise<ActionOutcome>;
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
  // Each slice is kept and shared across tabs as contract/state.json says.
  const keepAs = options.keepAs ?? 'inregister';
  const state = createStore(readKept(options.state, initialState(options.state), keepAs));
  const stopKeeping = keepAndShare(options.state, state, keepAs);
  const listeners = new Set<(outcome: ActionOutcome) => void>();
  /** The number of the latest call of each action, so an answer that comes late can be told from the newest one. */
  const turns = new Map<string, number>();

  function tell(outcome: ActionOutcome): ActionOutcome {
    for (const listener of listeners) listener(outcome);
    return outcome;
  }

  async function run(request: ActionRequest): Promise<ActionOutcome> {
    const { action, args, origin } = request;
    const known = actions[action];
    if (known === undefined) return tell({ action, status: 'unknown' });

    // Which state an action changes is written in the definition, as `sets`. Nothing about any one action is written here.
    if (known.call === undefined) {
      state.set(applySets(state.get(), known.sets, { args }));
      return tell({ action, status: 'done', result: undefined });
    }

    if (client === undefined || !isCallName(known.call)) return tell({ action, status: 'unknown' });
    const fields = collectFields(origin, calls[known.call]?.takes?.required ?? []);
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
    close: stopKeeping,
    onOutcome(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
