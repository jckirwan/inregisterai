/**
 * Following a page's data (record 0088), for every way a page is drawn. It asks each call with what the page's card says,
 * asks again when the shared state an input reads changes, and keeps what is shown until the answer to the newest question
 * is in: `pending` while it waits, `error` when it fails. It knows no framework: `ir-page` and the React adapter use it.
 */
import type { CallStatus } from '../render/bindings.ts';
import { inputOf } from './input.ts';
import { stableText } from './cache.ts';
import type { QuerySnapshot } from './cache.ts';
import type { ContractLayer } from './layer.ts';
import type { ContractState } from './store.ts';

/** One entry of a page card's `data`. */
export interface FollowedItem {
  readonly call: string;
  readonly input?: Readonly<Record<string, unknown>> | undefined;
  /** The map the answer goes through, by name. */
  readonly map?: string;
}

export interface FollowedData {
  /** Each answer to show, by the page's name for it. A new object only when one changed. */
  readonly data: Readonly<Record<string, unknown>>;
  /** Where each call is. */
  readonly status: Readonly<Record<string, CallStatus>>;
  /** Takes in the shared state: a call whose input changed is asked again. The first one starts the asking. */
  set(state: ContractState): void;
  stop(): void;
}

export interface FollowOptions {
  /** The page's name, for what is said when a call fails. */
  readonly page: string;
  readonly items: Readonly<Record<string, FollowedItem>>;
  /** Answers already shown, from the last time this page was followed. */
  readonly keep?: Readonly<Record<string, unknown>>;
  /** Told each time one call's place changes. `ended` is there when it answered or failed. */
  readonly changed: (ended?: { readonly name: string; readonly call: string; readonly status: 'ready' | 'error'; readonly reason?: string }) => void;
}

/** Who is signed in, for a definition that signs visitors in: `signed-out` when it does not. */
export function visitorStatus(state: ContractState | undefined, contract: ContractLayer | undefined): string {
  if (contract === undefined || !contract.visitor.used) return 'signed-out';
  const value = state?.['visitor'];
  const status = typeof value === 'object' && value !== null ? (value as { status?: unknown }).status : undefined;
  return typeof status === 'string' ? status : 'unknown';
}

export function followData(contract: ContractLayer, options: FollowOptions): FollowedData {
  let data: Readonly<Record<string, unknown>> = Object.fromEntries(Object.keys(options.items).flatMap(name => (options.keep !== undefined && Object.hasOwn(options.keep, name) ? [[name, options.keep[name]]] : [])));
  let status: Readonly<Record<string, CallStatus>> = Object.fromEntries(Object.keys(options.items).map(name => [name, Object.hasOwn(data, name) ? 'ready' : 'pending']));
  /** What is followed for each name, by the input it was asked with. */
  const watching = new Map<string, { readonly key: string; readonly stop: () => void }>();

  const report = (name: string, next: CallStatus, ended?: Parameters<FollowOptions['changed']>[0]): void => {
    status = { ...status, [name]: next };
    options.changed(ended);
  };

  /** An answer, or a failure with what there was before it. A failed call keeps the data that was shown, and says it failed. */
  const settle = (name: string, item: FollowedItem, value: unknown, reason?: string): void => {
    let failure = reason;
    if (value !== undefined) {
      try {
        const turned = item.map === undefined ? value : contract.map(item.map, value);
        if (!Object.is(data[name], turned)) data = { ...data, [name]: turned };
      } catch (error) {
        failure ??= error instanceof Error ? error.message : String(error);
      }
    }
    const next = failure === undefined ? 'ready' : 'error';
    if (failure !== undefined && status[name] !== 'error') console.error(`InRegisterAi: the call "${item.call}" for "${name}" on "${options.page}" failed: ${failure}`);
    report(name, next, { name, call: item.call, status: next, ...(failure === undefined ? {} : { reason: failure }) });
  };

  /**
   * Follows the cache entry for what this data is asked with now. A new input is a new question: the old one is let go, so an
   * answer to it that comes late is never shown, and the answer already there stays until the new one comes.
   */
  const watch = (name: string, item: FollowedItem, state: ContractState): void => {
    const asked = inputOf(item.input, state);
    const key = asked === undefined ? '' : stableText(asked.input ?? null);
    const before = watching.get(name);
    if (before?.key === key) return;
    before?.stop();
    watching.delete(name);
    if (asked === undefined) {
      status = { ...status, [name]: 'pending' };
      return;
    }
    const handle = contract.query(item.call, asked.input);
    /** Whether what is shown came from this question, so a question that is forgotten (a sign-out) takes it away. */
    let mine = false;
    let said: QuerySnapshot | undefined;
    const look = (): void => {
      const now = handle.get();
      // Only a new answer or a new failure is news: a fetch starting changes nothing that is shown.
      if (said !== undefined && now.status === said.status && Object.is(now.value, said.value) && now.error === said.error && now.status !== 'pending') return;
      said = now;
      if (now.status === 'ready') {
        mine = true;
        settle(name, item, now.value);
      } else if (now.status === 'failed') {
        settle(name, item, now.value, now.error ?? `The call "${item.call}" failed.`);
      } else {
        if (mine) {
          const { [name]: _gone, ...rest } = data;
          data = rest;
          mine = false;
        }
        // A visitor's call is not made while no one is signed in, so it is not waited for.
        const signedIn = visitorStatus(contract.state.get(), contract);
        if (!now.fetching && signedIn !== 'unknown' && signedIn !== 'signed-in' && contract.visitor.isVisitorCall(item.call)) settle(name, item, undefined, 'No visitor is signed in.');
        else report(name, 'pending');
      }
    };
    const stop = handle.subscribe(look);
    watching.set(name, { key, stop });
    look();
  };

  return {
    get data() {
      return data;
    },
    get status() {
      return status;
    },
    set(state) {
      for (const [name, item] of Object.entries(options.items)) watch(name, item, state);
    },
    stop() {
      for (const one of watching.values()) one.stop();
      watching.clear();
    },
  };
}
