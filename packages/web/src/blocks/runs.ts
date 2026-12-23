/**
 * How a block learns that the action its event asked for has finished.
 *
 * A block raises an event, and the page ties it to a named action. The page's listener cannot hand a value back through
 * a DOM event, so each event carries a list of runs on the side. The listener adds the run of its action to the list,
 * and the block waits for everything on it. An event nobody tied to an action has an empty list, and the block waits for nothing.
 */
const runs = new WeakMap<Event, Promise<unknown>[]>();

/** Starts the list for one event, before it is raised. */
export function openRuns(event: Event): void {
  runs.set(event, []);
}

/** Adds the whole run of one action to the event that asked for it. An event that is not being waited on ignores it. */
export function trackRun(event: Event, run: Promise<unknown>): void {
  runs.get(event)?.push(run);
}

/**
 * A promise that settles, success or failure, when every run on the event has ended. It says whether they all worked: a run
 * that threw, or that ended as `false`, did not (0093). `undefined` when no action was started.
 */
export function whenSettled(event: Event): Promise<boolean> | undefined {
  const list = runs.get(event);
  runs.delete(event);
  if (list === undefined || list.length === 0) return undefined;
  return Promise.allSettled(list).then(ends => ends.every(one => one.status === 'fulfilled' && one.value !== false));
}
