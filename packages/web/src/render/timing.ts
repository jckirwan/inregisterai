import type { StepTiming } from '@inregister/definition';

/** What is held for one step of one event: the time it waits, whether it was taken for good, and what waits its turn. */
interface Held {
  timer?: ReturnType<typeof setTimeout> | undefined;
  done?: boolean;
  next?: (() => void) | undefined;
}

/**
 * When a step of an event acts (0134): `debounce` waits until the event has been quiet for that long, `throttle` acts at once and
 * then at most once in that time, with the newest event last, `delay` acts that long after each event, and `once` acts the first
 * time only. One of these is kept for each drawn copy of a node, so two copies never share a wait.
 *
 * The answer says whether the step is to be taken now, in its place among the others. When it is not, `run` is called later, or
 * never. What `run` does then is the caller's: it reads the page as it is by that time, and does nothing on a page that has gone.
 */
export function timings(): (key: string, timing: StepTiming, run: () => void) => boolean {
  const steps = new Map<string, Held>();
  return (key, { debounce, throttle, delay, once }, run) => {
    if (debounce === undefined && throttle === undefined && delay === undefined && once !== true) return true;
    let held = steps.get(key);
    if (held === undefined) steps.set(key, (held = {}));
    const step = held;
    if (step.done === true) return false;
    if (debounce !== undefined) {
      clearTimeout(step.timer);
      step.timer = setTimeout(() => {
        step.timer = undefined;
        step.done = once === true;
        run();
      }, debounce);
      return false;
    }
    if (throttle !== undefined) {
      step.next = run;
      if (step.timer !== undefined) return false;
      const turn = (): void => {
        const next = step.next;
        step.next = undefined;
        step.done = once === true;
        step.timer = next === undefined || once === true ? undefined : setTimeout(turn, throttle);
        next?.();
      };
      turn();
      return false;
    }
    step.done = once === true;
    if (delay === undefined) return true;
    setTimeout(run, delay);
    return false;
  };
}
