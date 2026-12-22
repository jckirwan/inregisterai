import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { stableText } from '../contract/cache.ts';
import type { QueryHandle, QuerySnapshot } from '../contract/cache.ts';
import type { Answer, Reason } from '../contract/activation.ts';
import type { ContractLayer } from '../contract/layer.ts';
import { followData } from '../contract/follow-data.ts';
import type { FollowedData, FollowedItem } from '../contract/follow-data.ts';
import type { ContractState } from '../contract/store.ts';
import type { CallStatus } from '../render/bindings.ts';

/**
 * The React adapter. The core knows no framework; this file sits outside it and only reads it.
 * Import it as `@inregister/web/react`.
 *
 * `useName` asks for a name while drawing (a read, never an activation) and activates it from an effect.
 * `useQuery` reads the one shared cache of backend answers with `useSyncExternalStore`.
 */

const LayerContext = createContext<ContractLayer | undefined>(undefined);

/** Gives the hooks below their contract layer. */
export function ContractProvider({ layer, children }: { readonly layer: ContractLayer; readonly children?: ReactNode }): ReactNode {
  return createElement(LayerContext.Provider, { value: layer }, children);
}

/** The layer the nearest provider gives. */
export function useContract(): ContractLayer {
  const layer = useContext(LayerContext);
  if (layer === undefined) throw new Error('This needs a ContractProvider above it, with the contract layer.');
  return layer;
}

/**
 * What is known of a name: ready, pending, absent or error. It reads while drawing and activates the owner from an
 * effect, so the owner of a name that is pending joins the state and the component draws again as ready.
 */
export function useName(name: string, why: Reason = 'component'): Answer {
  const layer = useContract();
  const last = useRef<{ text: string; answer: Answer } | undefined>(undefined);
  // An answer is a fresh object each time it is asked for, so the same one is handed back while it says the same thing.
  const read = useCallback((): Answer => {
    const answer = layer.ask(name);
    const text = JSON.stringify(answer);
    if (last.current?.text === text) return last.current.answer;
    last.current = { text, answer };
    return answer;
  }, [layer, name]);
  const subscribe = useCallback(
    (tell: () => void) => {
      const stopState = layer.state.subscribe(tell);
      const stopReports = layer.onReport(tell);
      return () => {
        stopState();
        stopReports();
      };
    },
    [layer],
  );
  const answer = useSyncExternalStore(subscribe, read, read);
  useEffect(() => {
    void layer.need(name, why);
  }, [layer, name, why]);
  return answer;
}

/** A query as a component sees it. */
export type QueryResult = QuerySnapshot & { readonly refetch: () => void };

/** One call and its input, read from the shared cache. UI state may drive the input; it never holds the answer. */
export function useQuery(call: string, input?: unknown): QueryResult {
  const layer = useContract();
  const key = `${call}\u0000${stableText(input ?? null)}`;
  // The same call and input is the same handle, however often the component draws.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `input`
  const handle: QueryHandle = useMemo(() => layer.query(call, input), [layer, key]);
  const snapshot = useSyncExternalStore(handle.subscribe, handle.get, handle.get);
  return useMemo(() => ({ ...snapshot, refetch: handle.refetch }), [snapshot, handle]);
}

/**
 * Several queries at once, for a page that lists how many it has. The result keeps its place and its object while no
 * answer changed, so the page is drawn again only when something it reads did.
 */
export function useQueries(wanted: readonly { readonly call: string; readonly input?: unknown }[]): readonly QuerySnapshot[] {
  const layer = useContract();
  const key = stableText(wanted.map(item => [item.call, item.input ?? null]));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `wanted`
  const handles = useMemo(() => wanted.map(item => layer.query(item.call, item.input)), [layer, key]);
  const last = useRef<readonly QuerySnapshot[]>([]);
  const subscribe = useCallback(
    (tell: () => void) => {
      const stops = handles.map(handle => handle.subscribe(tell));
      return () => {
        for (const stop of stops) stop();
      };
    },
    [handles],
  );
  const read = useCallback((): readonly QuerySnapshot[] => {
    const now = handles.map(handle => handle.get());
    if (now.length === last.current.length && now.every((snapshot, index) => Object.is(snapshot, last.current[index]))) return last.current;
    last.current = now;
    return now;
  }, [handles]);
  return useSyncExternalStore(subscribe, read, read);
}

/** What a page has of its data, where each call is, and the shared state that goes with them. */
export interface PageData {
  readonly data: Readonly<Record<string, unknown>>;
  readonly status: Readonly<Record<string, CallStatus>>;
  readonly state: ContractState;
}

/**
 * The data of a page from its card, as `ir-page` follows it (record 0088): a call whose input reads shared state is asked
 * again when that state changes, and what is shown stays until the answer to the newest question is in. Hand the three to
 * `drawPage`, then to the drawn page's `loaded(data, status, state)` each time the answer changes.
 */
export function usePageData(page: { readonly name: string; readonly data?: Readonly<Record<string, FollowedItem>> } | undefined): PageData {
  const layer = useContract();
  const key = stableText([page?.name ?? null, page?.data ?? null]);
  const store = useMemo(() => {
    const items = page?.data ?? {};
    const pending: PageData['status'] = Object.fromEntries(Object.keys(items).map(name => [name, 'pending']));
    let followed: FollowedData | undefined;
    let snapshot: PageData = { data: {}, status: pending, state: layer.state.get() };
    let left = layer.visitor.left();
    const read = (): PageData => {
      left = layer.visitor.left();
      return { data: followed?.data ?? {}, status: followed?.status ?? pending, state: layer.state.get() };
    };
    return {
      // A visitor who left since the last reading takes their rows with them, even while nothing is listened to.
      get: (): PageData => {
        if (left !== layer.visitor.left()) snapshot = read();
        return snapshot;
      },
      subscribe(tell: () => void): () => void {
        let taking = true;
        const publish = (): void => {
          if (taking) return;
          snapshot = read();
          tell();
        };
        const mine = followData(layer, { page: page?.name ?? '', items, keep: followed, changed: publish });
        followed = mine;
        const take = (): void => {
          taking = true;
          mine.set(layer.state.get());
          taking = false;
          publish();
        };
        const stop = layer.state.subscribe(take);
        take();
        return () => {
          stop();
          mine.stop();
        };
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `page`
  }, [layer, key]);
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
