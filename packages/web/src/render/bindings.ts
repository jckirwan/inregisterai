import { stateAt } from '../contract/store.ts';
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

/**
 * One place in a drawn page that reads shared state or a call's answer, and how to bring that one place up to date.
 *
 * A page is drawn once. After that, a change reaches only the places that read the part that changed:
 * a setting or words on one block are set in place, and a part of the page shown by `when` or repeated by `each` is drawn
 * again on its own. Nothing else is touched, so nothing flickers, focus stays where it is, and what a person typed stays.
 */
export interface Binding {
  /** The paths this place reads, with their start: `state.cart.size`, `data.people`, `status.people`. */
  readonly paths: readonly string[];
  /** Brings the place up to date. */
  readonly update: (live: Live) => void;
  /** Places inside this one. They hear about a change when this place itself was not drawn again. */
  readonly inside?: () => readonly Binding[];
}

/** Every path a value reads at any depth, in a bind, in a helper's args, or in the blanks of a word, whose start passes `keep`. */
function pathsIn(value: unknown, keep: (path: string) => boolean): string[] {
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

let collecting: Binding[] | undefined;

/** Draws with `draw`, and keeps every binding made while drawing in `into`. */
export function collect<T>(into: Binding[], draw: () => T): T {
  const outer = collecting;
  collecting = into;
  try {
    return draw();
  } finally {
    collecting = outer;
  }
}

/** Keeps a binding for the drawing in progress. Outside a drawing there is nothing to keep it for. */
export function bind(binding: Binding): void {
  collecting?.push(binding);
}

/** Whether any of the paths reads something different in `next` than in `before`. */
export function changed(paths: readonly string[], before: Live, next: Live): boolean {
  return paths.some(path => !Object.is(stateAt(before as unknown as ContractState, path), stateAt(next as unknown as ContractState, path)));
}

/** Tells each binding whose paths changed. A binding that was not drawn again passes the change to the bindings inside it. */
export function dispatch(bindings: readonly Binding[], before: Live, next: Live): void {
  for (const binding of bindings) {
    if (changed(binding.paths, before, next)) binding.update(next);
    else if (binding.inside !== undefined) dispatch(binding.inside(), before, next);
  }
}
