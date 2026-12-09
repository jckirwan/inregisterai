import { stateAt } from '../contract/store.ts';
import type { ContractState } from '../contract/store.ts';

/**
 * One place in a drawn page that reads shared state, and how to bring that one place up to date.
 *
 * A page is drawn once. After that, a change to shared state reaches only the places that read the part that changed:
 * a setting or words on one block are set in place, and a part of the page shown by `when` or repeated by `each` is drawn
 * again on its own. Nothing else is touched, so nothing flickers, focus stays where it is, and what a person typed stays.
 */
export interface Binding {
  /** The `state.` paths this place reads, without `state.`. */
  readonly paths: readonly string[];
  /** Brings the place up to date with the new state. */
  readonly update: (state: ContractState) => void;
  /** Places inside this one. They hear about a change when this place itself was not drawn again. */
  readonly inside?: () => readonly Binding[];
}

/** Every `state.` path a value reads, at any depth: in a bind, in a helper's args, or in the blanks of a word. */
export function statePaths(value: unknown): string[] {
  const found = new Set<string>();
  const visit = (at: unknown): void => {
    if (Array.isArray(at)) {
      at.forEach(visit);
      return;
    }
    if (typeof at !== 'object' || at === null) return;
    const bind = (at as { $bind?: unknown }).$bind;
    if (typeof bind === 'string' && bind.startsWith('state.')) found.add(bind.slice('state.'.length));
    Object.values(at).forEach(visit);
  };
  visit(value);
  return [...found];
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
export function changed(paths: readonly string[], before: ContractState, next: ContractState): boolean {
  return paths.some(path => !Object.is(stateAt(before, path), stateAt(next, path)));
}

/** Tells each binding whose paths changed. A binding that was not drawn again passes the change to the bindings inside it. */
export function dispatch(bindings: readonly Binding[], before: ContractState, next: ContractState): void {
  for (const binding of bindings) {
    if (changed(binding.paths, before, next)) binding.update(next);
    else if (binding.inside !== undefined) dispatch(binding.inside(), before, next);
  }
}
