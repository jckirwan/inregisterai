/**
 * What a control shows once the save its press asked for did not work (0093).
 *
 * A toggle button, a switch and a checkbox turn over at the press, before the save is known to have worked. When it did not,
 * the page has nothing new to say, so nothing would ever turn them back. The drawer knows what the page's data says of each
 * control it drew, so it sets that one control again. The page is not walked.
 */
import type { Bind } from '@inregister/definition';
import { isBind } from './resolve.ts';

/** A block that turns itself over at a press: `toggle-button`, `switch` and `checkbox`. */
interface TurnsOver extends Element {
  /** The setting that says whether it is on. */
  readonly turns: string;
  /** Shows this again, and raises nothing. */
  putBack(on: boolean): void;
}

/** What the page says of one control: the value as written, and what it comes to now. */
interface Said {
  readonly written: unknown;
  readonly value: unknown;
}

interface Presses {
  said(): Said;
  /** Runs still out. A switch may be pressed again while one is. */
  out: number;
  /** What it showed before the oldest run still out, or since the last one that worked: for a control bound to nothing. */
  good: boolean;
  /** The newest press, which decides what is shown. */
  newest?: { readonly event: Event; failed: boolean };
}

const controls = new WeakMap<EventTarget, Presses>();

/** What a control raises on itself once it was put back. No card lists it: only `press-one` hears it, to press the one it unpressed. */
export const PUT_BACK = 'ir-put-back';

/**
 * Shows a control as the page's data says. Bound to nothing, it shows `was`. Bound to a local value, it is left alone: the
 * composition owns that value.
 */
export function showSaid(element: EventTarget, was: boolean): void {
  const held = controls.get(element);
  if (held === undefined) return;
  const { written, value } = held.said();
  if (isBind(written) && (written as Bind).$bind.startsWith('local.')) return;
  (element as TurnsOver).putBack(isBind(written) ? String(value) === 'true' : was);
}

const turnsOver = (element: Element): element is TurnsOver => typeof (element as Partial<TurnsOver>).putBack === 'function';

/** Keeps what the page says of a control the drawer made, for one that turns itself over. `said` is asked for its setting. */
export function followSaid(element: Element, said: (setting: string) => Said): void {
  if (turnsOver(element)) controls.set(element, { said: () => said(element.turns), out: 0, good: false });
}

/**
 * Follows the run a press asked for. If the newest press did not work, the control shows what the data says now, so data
 * that changed meanwhile wins. Bound to nothing, it goes back to what it showed. Bound to a local value, it is left alone:
 * the composition owns that value.
 */
export function followPress(event: Event, run: Promise<boolean>, gone: () => boolean): void {
  const element = event.composedPath()[0];
  const held = element === undefined ? undefined : controls.get(element);
  const value = event instanceof CustomEvent ? (event.detail as { readonly value?: unknown } | null)?.value : undefined;
  if (held === undefined || event.type !== 'change' || typeof value !== 'boolean') return;
  if (held.out === 0) held.good = !value;
  held.out += 1;
  // One press may be heard twice, by its own node and by the page round a composition. It is still one press.
  if (held.newest?.event !== event) held.newest = { event, failed: false };
  void run.then(done => {
    held.out -= 1;
    const newest = held.newest?.event === event ? held.newest : undefined;
    // Heard twice, a press worked only when both of its runs did.
    if (done && newest?.failed !== true) held.good = value;
    else if (!done && newest !== undefined) newest.failed = true;
    if (held.newest?.failed !== true || gone()) return;
    showSaid(element as Element, held.good);
    (element as Element).dispatchEvent(new CustomEvent(PUT_BACK, { bubbles: true, composed: true }));
  });
}
