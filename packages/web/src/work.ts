/**
 * How much work the helpers of one draw may do (0084). It is counted as it is done, by the loops themselves: an item looked
 * at, two things compared, letters put together. So no shape of list, test or nesting has to be thought of beforehand, and
 * the same draw comes to the same count on every machine, which a clock would not.
 */

/** For one draw of a page. A table of 1,000 rows, each looked for in a list of 1,000, comes to 1 million. */
export const DRAW_WORK = 20_000_000;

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

/** Whether the limit set now has run out. */
export const isSpent = (): boolean => left !== undefined && left < 0;

let saidStopped = false;

/** Says, once, that a draw ran out of work, and where it was then. Never a value: it may be a visitor's. */
export function sayStopped(at: string): void {
  if (saidStopped) return;
  saidStopped = true;
  console.error(`InRegisterAi: this page asked for more work than one draw may do. It stopped at ${at}, which gives nothing, as does everything like it after. Hand helpers shorter lists and words, or ask a backend, with a call, for the answer.`);
}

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

/** One draw: a page inside a page, or a helper inside a helper, shares the limit already set. */
export const inOneDraw = <T>(work: () => T): T => (left === undefined ? withWork(DRAW_WORK, work) : work());
