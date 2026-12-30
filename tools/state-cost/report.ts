/** What the browser reports for one change, and how the gate judges it. No DOM here, so `bun test` can run it. */

/** What was seen while one change ran. */
export interface Seen {
  /** Mutation records of any kind. */
  readonly records: number;
  readonly added: number;
  readonly removed: number;
  /** Attributes and text written. */
  readonly written: number;
  /** The parts (by name) that had a record in them. */
  readonly touched: readonly string[];
  /** Records outside every part that may change, one line each, as `kind target`. */
  readonly outside: readonly string[];
  /** Nodes taken out and put back: removed in one record and added in another. */
  readonly putBack: readonly string[];
  /** Elements that were on the page before and are gone, outside the parts that may change. */
  readonly lostOutside: readonly string[];
  /** The sum of layout shift scores. */
  readonly layoutShift: number;
  /** How many long tasks (over 50 ms) and their total time. */
  readonly longTasks: number;
  readonly longTaskMs: number;
  /** What this browser does not report, of `layout-shift` and `longtask`: their counts say nothing then. */
  readonly unreported: readonly string[];
  /** How long an action took to run and reach the page, in milliseconds. Nothing for a change that is not an action. */
  readonly changeMs?: number;
  /** First paint only: parts that were shown, and were somewhere else once the page settled. */
  readonly moved: readonly string[];
  /** First paint only: nodes taken out that were not a placeholder for a call still on its way. */
  readonly drawnTwice: readonly string[];
}

/** One limit and why it is what it is. */
export type Limit = readonly [number, string];

/** The limits for one change, from `budgets.json`. */
export interface Budget {
  readonly maxRecords?: Limit;
  readonly maxAdded?: Limit;
  readonly maxRemoved?: Limit;
  readonly layoutShift?: Limit;
  readonly longTasks?: Limit;
  readonly longTaskMs?: Limit;
  readonly changeMs?: Limit;
}

export const LIMITS = ['maxRecords', 'maxAdded', 'maxRemoved', 'layoutShift', 'longTasks', 'longTaskMs', 'changeMs'] as const;

const VALUE: Readonly<Record<(typeof LIMITS)[number], (seen: Seen) => number | undefined>> = {
  maxRecords: seen => seen.records,
  maxAdded: seen => seen.added,
  maxRemoved: seen => seen.removed,
  layoutShift: seen => (seen.unreported.includes('layout-shift') ? undefined : seen.layoutShift),
  longTasks: seen => (seen.unreported.includes('longtask') ? undefined : seen.longTasks),
  longTaskMs: seen => (seen.unreported.includes('longtask') ? undefined : seen.longTaskMs),
  changeMs: seen => seen.changeMs,
};

const clip = (lines: readonly string[]): string => `${lines.slice(0, 6).join('; ')}${lines.length > 6 ? `; and ${lines.length - 6} more` : ''}`;

/**
 * What breaks the promise for one change. `readers` are the parts that read the key: nothing else may change. An empty list
 * means the change cost only what it must, within its budget.
 */
export function judge(seen: Seen, budget: Budget, readers: readonly string[]): string[] {
  const broken: string[] = [];
  if (seen.outside.length > 0) broken.push(`touched outside ${readers.length === 0 ? 'any part' : readers.join(', ')}: ${clip(seen.outside)}`);
  if (readers.length > 0 && seen.records === 0) broken.push(`nothing changed in ${readers.join(', ')}, so the change was not seen`);
  const stray = seen.touched.filter(name => !readers.includes(name));
  if (stray.length > 0) broken.push(`changed parts that do not read the key: ${stray.join(', ')}`);
  if (seen.lostOutside.length > 0) broken.push(`elements outside the readers were replaced: ${clip(seen.lostOutside)}`);
  if (seen.putBack.length > 0) broken.push(`nodes taken out and put back (a redraw, not an update): ${clip(seen.putBack)}`);
  if (seen.drawnTwice.length > 0) broken.push(`drawn twice: ${clip(seen.drawnTwice)}`);
  if (seen.moved.length > 0) broken.push(`moved after first shown: ${seen.moved.join(', ')}`);
  for (const name of LIMITS) {
    const limit = budget[name];
    if (limit === undefined) continue;
    const value = VALUE[name](seen);
    // What was not seen is not a 0: a gate that cannot look must not pass.
    if (value === undefined) broken.push(`${name} was not measured, so its budget of ${limit[0]} is not held`);
    else if (value > limit[0]) broken.push(`${name} ${Number(value.toFixed(4))} is over its budget of ${limit[0]} (${limit[1]})`);
  }
  return broken;
}
