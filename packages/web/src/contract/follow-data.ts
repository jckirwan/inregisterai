/**
 * Following a page's data (record 0088), for every way a page is drawn. It asks each call with what the page's card says,
 * asks again when the shared state an input reads changes, and keeps what is shown until the answer to the newest question
 * is in: `pending` while it waits, `error` when it fails. It knows no framework: `ir-page` and the React adapter use it.
 *
 * An answer about a visitor is kept only for the visitor it was shown to (0060, 0075). What it is goes with it, taken down
 * as it arrives, and is looked at each time the data is read, so it is gone at once whatever the current question is doing, and no adapter can hand it on.
 */
import { ownValue } from '../own.ts';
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
  /** The last following of this page by the same layer, whose answers are shown until new ones come. */
  readonly keep?: FollowedData | undefined;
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

/** What an answer is, taken down as it arrives. Whose it is is decided from this alone. */
interface Arrived {
  readonly call: string;
  readonly map: string | undefined;
  /** It was about the visitor (`visitor.theirs`), and this many visitors had left. */
  readonly theirs: boolean;
  readonly left: number;
}

/** The record of each answer a following shows, by name. */
const records = new WeakMap<FollowedData, Map<string, Arrived>>();

export function followData(contract: ContractLayer, options: FollowOptions): FollowedData {
  const names = Object.keys(options.items);
  // Read before its records: reading clears what is no longer this visitor's.
  const kept = options.keep?.data;
  const before = options.keep === undefined ? undefined : records.get(options.keep);
  const record = new Map<string, Arrived>();
  // An answer is carried only to the same call and map under the same name.
  for (const name of names) {
    const was = before?.get(name);
    const item = ownValue(options.items, name);
    if (was !== undefined && item !== undefined && was.call === item.call && was.map === item.map) record.set(name, was);
  }
  let data: Readonly<Record<string, unknown>> = Object.fromEntries(names.flatMap(name => (kept !== undefined && record.has(name) && Object.hasOwn(kept, name) ? [[name, ownValue(kept, name)]] : [])));
  let status: Readonly<Record<string, CallStatus>> = Object.fromEntries(names.map(name => [name, Object.hasOwn(data, name) ? 'ready' : 'pending']));

  /** Takes off what was about a visitor who has since left, and anything with no record. Asked before anything is read. */
  const clear = (): void => {
    for (const name of Object.keys(data)) {
      const was = record.get(name);
      // A call since shut answered as public what is a visitor's (0060).
      if (was !== undefined && !contract.isShut(was.call) && (!was.theirs || was.left === contract.visitor.left())) continue;
      const { [name]: _gone, ...rest } = data;
      data = rest;
      status = { ...status, [name]: 'pending' };
    }
  };

  /** What is followed for each name, by the input it was asked with. */
  const watching = new Map<string, { readonly key: string; readonly stop: () => void }>();

  const report = (name: string, next: CallStatus, ended?: Parameters<FollowOptions['changed']>[0]): void => {
    status = { ...status, [name]: next };
    options.changed(ended);
  };

  /** An answer, or a failure with what there was before it. A failed call keeps the data that was shown, and says it failed. */
  const settle = (name: string, item: FollowedItem, value: unknown, reason?: string): void => {
    clear();
    let failure = reason;
    if (value !== undefined) {
      try {
        const turned = item.map === undefined ? value : contract.map(item.map, value);
        if (!Object.is(ownValue(data, name), turned)) data = { ...data, [name]: turned };
        record.set(name, { call: item.call, map: item.map, theirs: contract.visitor.theirs(item), left: contract.visitor.left() });
      } catch (error) {
        failure ??= error instanceof Error ? error.message : String(error);
      }
    }
    const next = failure === undefined ? 'ready' : 'error';
    if (failure !== undefined && ownValue(status, name) !== 'error') console.error(`InRegisterAi: the call "${item.call}" for "${name}" on "${options.page}" failed: ${failure}`);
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
    let said: QuerySnapshot | undefined;
    const look = (): void => {
      const now = handle.get();
      // Only a new answer or a new failure is news: a fetch starting changes nothing that is shown.
      const same = said !== undefined && now.status === said.status && Object.is(now.value, said.value) && now.error === said.error && now.status !== 'pending';
      const again = same && now.status === 'ready' && now.at !== said?.at;
      if (same && !again) return;
      said = now;
      if (again) clear();
      if (again && record.has(name) && ownValue(status, name) === 'ready') {
        // The same answer came again (issue 422): that is said, and nothing is mapped or drawn for it.
        options.changed({ name, call: item.call, status: 'ready' });
        return;
      }
      if (now.status === 'ready') {
        settle(name, item, now.value);
      } else if (now.status === 'failed') {
        settle(name, item, now.value, now.error ?? `The call "${item.call}" failed.`);
      } else {
        // A forgotten question takes nothing off the screen here: what was a visitor's goes by its record (`clear`), and
        // public rows stay while they are asked for again.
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

  const followed: FollowedData = {
    get data() {
      clear();
      return data;
    },
    get status() {
      clear();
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
  records.set(followed, record);
  return followed;
}
