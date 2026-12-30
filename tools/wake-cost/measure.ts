/**
 * What one load of a page gave, and whether it is a measure at all (issue 547). A page that never woke has no long task either, and a
 * trace that lost the mark looks the same, so a figure that was not seen is never a 0. No browser here, so `bun test` can run it.
 */

export interface TraceEvent { readonly name: string; readonly ts: number; readonly dur?: number; readonly tid: number; readonly pid: number }

/** A load gives its figures, or says what was not seen in it. */
export type Load<T> = { readonly seen: T } | { readonly missing: string };

/** How many times a load is made before the run fails: a busy machine may lose a trace once. */
export const LOADS = 3;

/** Makes a load again while something was not seen in it. Fails, and says which page and what was missing, when that never ends. */
export async function measured<T>(page: string, load: () => Promise<Load<T>>, say: (line: string) => void = console.error): Promise<T> {
  let missing = '';
  for (let at = 1; at <= LOADS; at += 1) {
    const given = await load();
    if ('seen' in given) return given.seen;
    missing = given.missing;
    say(`${page}, load ${at} of ${LOADS} is not a measure: ${missing}.`);
  }
  throw new Error(`FAIL ${page}: ${missing}, in ${LOADS} loads. Nothing was measured, so nothing is within budget.`);
}

export interface Traced {
  /** When the wake began. */
  readonly wake: number;
  /** What the page's own thread did from then on. */
  readonly main: readonly TraceEvent[];
  /** Its tasks, each with when it began and how long it took in milliseconds. */
  readonly tasks: readonly { readonly from: number; readonly ms: number }[];
  /** The time it spent in events of these names from the wake on, in milliseconds, or before it. */
  total(names: readonly string[]): number;
  before(names: readonly string[]): number;
}

const spent = (events: readonly TraceEvent[], names: readonly string[]): number => events.filter(event => names.includes(event.name)).reduce((sum, event) => sum + (event.dur ?? 0) / 1000, 0);

/** Reads a trace from its `wake` mark on. The wake is in a task, and styles the page: a trace with neither has lost them. */
export function traced(events: readonly TraceEvent[], lost = false): Load<Traced> {
  if (lost) return { missing: 'the browser lost part of the trace' };
  const wake = events.find(event => event.name === 'wake');
  if (wake === undefined) return { missing: 'no wake was seen: the page did not wake, or the trace lost the mark' };
  const thread = events.filter(event => event.tid === wake.tid && event.pid === wake.pid);
  const main = thread.filter(event => event.dur !== undefined && event.ts + event.dur >= wake.ts);
  const tasks = main.filter(event => event.name === 'RunTask').map(event => ({ from: event.ts, ms: (event.dur ?? 0) / 1000 }));
  if (tasks.length === 0) return { missing: 'the trace has no task from the wake on' };
  if (!main.some(event => event.name === 'UpdateLayoutTree')) return { missing: 'the trace has no style work from the wake on' };
  return { seen: { wake: wake.ts, main, tasks, total: names => spent(main, names), before: names => spent(thread.filter(event => event.ts < wake.ts), names) } };
}

/** What the page wrote down as it woke (`entry.ts`). */
export interface Spent { readonly define: number; readonly layer: number; readonly draw: number; readonly live: number; readonly records: number; readonly asked: number }

/** What the page wrote down, when it is all there. `follows` is a page that asks its calls again itself. */
export function written(said: Spent | undefined, follows: boolean): Load<Spent> {
  if (said === undefined) return { missing: 'the page did not say what its wake took' };
  if (!(said.live > 0)) return { missing: 'the page woke and was never drawn' };
  if (follows && !(said.asked > 0)) return { missing: 'the page never asked its calls again' };
  return { seen: said };
}

/** What a page of the demo site wrote down (`site.ts`). */
export interface SiteSaid { readonly tasks?: readonly { readonly at: number; readonly ms: number }[]; readonly awake: boolean; readonly watched: boolean }

/** The long tasks of a site's page, when it was awake and its browser reports them. */
export function siteTasks({ tasks, awake, watched }: SiteSaid): Load<NonNullable<SiteSaid['tasks']>> {
  if (!awake) return { missing: 'no wake was seen: the page was not awake when it was read' };
  if (!watched || tasks === undefined) return { missing: 'the browser does not report long tasks' };
  return { seen: tasks };
}
