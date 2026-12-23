/**
 * For a site that is half moved: when something on the old side changes data, the contract's cached answers are marked old.
 * A Redux middleware. `when` is any action matcher, such as `api.endpoints.addBook.matchFulfilled`.
 */
import type { Middleware } from '@reduxjs/toolkit';

export interface OldMark {
  readonly when: (action: never) => boolean;
  /** The contract's reading calls that are out of date after it. */
  readonly calls: readonly string[];
}

/** `invalidate` is the contract layer's: `calls => layer.invalidate(calls)`. It may name a layer that is made later. */
export function markOld(marks: readonly OldMark[], invalidate: (calls: readonly string[]) => void): Middleware {
  return () => next => action => {
    const result = next(action);
    for (const mark of marks) if ((mark.when as (seen: unknown) => boolean)(action)) invalidate(mark.calls);
    return result;
  };
}
