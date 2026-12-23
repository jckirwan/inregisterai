/**
 * How much work one value that goes through a site's own helper may do (0084). It is counted as it is done, by the loops
 * themselves: an item looked at, two things compared, letters put together. So no shape of list, test or nesting has to be
 * thought of beforehand, and the same value comes to the same count on every machine, which a clock would not.
 *
 * Each such value has a limit of its own, so one that runs out takes nothing from the rest of the page. The product's own
 * helpers, used straight on a page, have none.
 */
export const BIND_WORK = 20_000_000;

/** Thrown where the work runs out. Whoever set the limit says so. */
export class TooMuchWork extends Error {
  constructor() {
    super('it is more work than is allowed');
  }
}

let left: number | undefined;

/** Counts some work, and stops when there is none left. Free where no limit is set. */
export function spend(work: number): void {
  if (left === undefined) return;
  left -= work;
  if (left < 0) throw new TooMuchWork();
}

/** Whether a limit is set now: what is inside a value that is being worked out shares that value's. */
export const isCounting = (): boolean => left !== undefined;

/** Does something with a limit of its own on the work in it. */
export function withWork<T>(most: number, work: () => T): T {
  const before = left;
  left = most;
  try {
    return work();
  } finally {
    left = before;
  }
}
