import { HOLD_STARTED } from '../blocks/hold.ts';
import type { HoldStarted } from '../blocks/hold.ts';
import type { Behaviour } from './behaviour.ts';

/** A block that can be held for its group: `button` and `toggle-button`. */
interface Holdable extends Element {
  holdShared(): () => void;
}

const canHold = (one: Element): one is Holdable => typeof (one as Partial<Holdable>).holdShared === 'function';

/** Every block inside that can be held, in a part's shadow root too. */
function* holdable(root: ParentNode): Generator<Holdable> {
  for (const one of root.querySelectorAll('*')) {
    if (canHold(one)) yield one;
    if (one.shadowRoot !== null) yield* holdable(one.shadowRoot);
  }
}

/**
 * `hold-together`: while the press of one button inside the atom is saving, the other buttons inside it are held too (0093).
 * The button that starts to wait says so with an event that bubbles, carrying its run. The rest are held for that run and
 * let go when it ends, worked or failed, or when the atom leaves the page. Nothing is written to state and the page is not
 * walked, so a list of any length pays for the pressed row alone.
 */
export const behaviour: Behaviour = {
  name: 'hold-together',
  attach(context) {
    const { element } = context;
    /** What is held for each run still out. */
    const runs = new Map<Promise<unknown>, { readonly from: EventTarget | undefined; readonly held: Map<Holdable, () => void> }>();
    /** A button the page draws while a run is out is held as well. It watches only while something is held. */
    const watch = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(() => {
      for (const run of runs.keys()) hold(run);
    });

    function hold(run: Promise<unknown>): void {
      const group = runs.get(run);
      if (group === undefined) return;
      for (const one of holdable(element)) if (one !== group.from && !group.held.has(one)) group.held.set(one, one.holdShared());
    }

    function release(run: Promise<unknown>): void {
      const group = runs.get(run);
      if (!runs.delete(run)) return;
      if (runs.size === 0) watch?.disconnect();
      for (const free of group?.held.values() ?? []) free();
    }

    const started = (event: Event): void => {
      const { run } = (event as CustomEvent<HoldStarted>).detail;
      if (runs.has(run)) return;
      if (runs.size === 0) watch?.observe(element, { childList: true, subtree: true });
      runs.set(run, { from: event.composedPath()[0], held: new Map() });
      hold(run);
      const end = (): void => release(run);
      run.then(end, end);
    };
    element.addEventListener(HOLD_STARTED, started);
    return {
      update: () => undefined,
      detach() {
        element.removeEventListener(HOLD_STARTED, started);
        for (const run of [...runs.keys()]) release(run);
      },
    };
  },
};
