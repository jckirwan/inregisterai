import type { ContractState } from '../contract/store.ts';

/** Where one of a page's calls is: still on its way, answered, or failed. A page reads it as `status.<name>`. */
export type CallStatus = 'pending' | 'ready' | 'error';

/**
 * What a drawn page follows after it is drawn: shared state, the page's data, and where each of its calls is.
 * Data comes in one call at a time, so the parts that wait for a call fill in on their own and the rest of the page stays.
 */
export interface Live {
  readonly state: ContractState;
  readonly data: Readonly<Record<string, unknown>>;
  readonly status: Readonly<Record<string, CallStatus>>;
}

/** The starts of a path that a drawn page follows. */
const LIVE_STARTS = ['state.', 'data.', 'status.'] as const;

/** Every path a value reads at any depth, in a bind, in a helper's args, or in the blanks of a word, whose start passes `keep`. */
export function pathsIn(value: unknown, keep: (path: string) => boolean): string[] {
  const found = new Set<string>();
  const visit = (at: unknown): void => {
    if (Array.isArray(at)) {
      at.forEach(visit);
      return;
    }
    if (typeof at !== 'object' || at === null) return;
    const bind = (at as { $bind?: unknown }).$bind;
    if (typeof bind === 'string' && keep(bind)) found.add(bind);
    Object.values(at).forEach(visit);
  };
  visit(value);
  return [...found];
}

/** Every `state.` path a value reads, at any depth, without `state.`. */
export function statePaths(value: unknown): string[] {
  return pathsIn(value, path => path.startsWith('state.')).map(path => path.slice('state.'.length));
}

/** Every path a value reads that a drawn page follows: shared state, the page's data, and its calls' status. */
export function livePaths(value: unknown): string[] {
  return pathsIn(value, path => LIVE_STARTS.some(start => path.startsWith(start)));
}
