/**
 * Judging what a page did while nothing happened (issue 419). The measuring is in `run.ts`.
 */

/** What Chromium counted on one page over the idle time. */
export interface Idle {
  readonly styleRecalcs: number;
  readonly layouts: number;
  readonly scriptMs: number;
}

/** A limit and its one-line reason. */
export type Limit = readonly [number, string];

export type Budget = Readonly<Record<keyof Idle, Limit>>;

export const COUNTS = ['styleRecalcs', 'layouts', 'scriptMs'] as const satisfies readonly (keyof Idle)[];

/** One line for each count over its limit. No lines is a pass. */
export function judge(seen: Idle, budget: Budget): string[] {
  return COUNTS.flatMap(name => {
    const [limit, why] = budget[name];
    return seen[name] > limit ? [`${name} ${Math.round(seen[name])} while idle is over its budget of ${limit} (${why})`] : [];
  });
}
