/**
 * What a control shows once the save its press asked for did not work (0093).
 *
 * A toggle button, a switch and a checkbox turn over at the press, and a select, a slider and a radio show the new choice,
 * before the save is known to have worked. When it did not, the page has nothing new to say, so nothing would ever turn them
 * back. The drawer knows what the page's data says of each control it drew, so it sets that one control again. The page is
 * not walked. Choosing one radio lets go of another, so the whole set is shown again.
 */
import type { Bind } from '@inregister/definition';
import { isBind } from './resolve.ts';

/** A block that shows a choice before it is saved: `toggle-button`, `switch`, `checkbox`, `select`, `slider` and `radio`. */
export interface TurnsOver extends Element {
  /** The setting that says whether it is on, or what it holds. */
  readonly turns: string;
  /** Shows this again, and raises nothing. */
  putBack(value: unknown): void;
  /** What it showed before the newest press, for one that is not just on or off. For a radio, the one of its set that was on. */
  readonly earlier?: unknown;
  /** For a radio: every one of its set, itself too. */
  mates?(): readonly TurnsOver[];
}

/** What the page says of one control: the value as written, and what it comes to now. */
interface Said {
  readonly written: unknown;
  readonly value: unknown;
}

interface Presses {
  /** Runs still out. A switch may be pressed again while one is. */
  out: number;
  /** What it showed before the oldest run still out, or since the last one that worked: for a control bound to nothing. */
  good: unknown;
  /** The newest press, which decides what is shown. */
  newest?: { readonly event: Event; failed: boolean };
}

/** What the page says of each control the drawer made, asked for when it is needed. */
const controls = new WeakMap<EventTarget, () => Said>();
/** The presses of each control. The radios of a set share one. */
const pressed = new WeakMap<EventTarget, Presses>();

/** What a control raises on itself once it was put back. No card lists it: only `press-one` hears it, to press the one it unpressed. */
export const PUT_BACK = 'ir-put-back';

/**
 * Shows a control as the page's data says. Bound to nothing, it shows `was`. Bound to a local value, it is left alone: the
 * composition owns that value.
 */
export function showSaid(element: EventTarget, was: unknown): void {
  const said = controls.get(element)?.();
  if (said === undefined) return;
  const { written, value } = said;
  if (isBind(written) && (written as Bind).$bind.startsWith('local.')) return;
  (element as TurnsOver).putBack(isBind(written) ? value : was);
}

const turnsOver = (element: Element): element is TurnsOver => typeof (element as Partial<TurnsOver>).putBack === 'function';

/** Keeps what the page says of a control the drawer made, for one that turns itself over. `said` is asked for its setting. */
export function followSaid(element: Element, said: (setting: string) => Said): void {
  if (turnsOver(element)) controls.set(element, () => said(element.turns));
}

/**
 * Follows the run a press asked for. If the newest press did not work, the control shows what the data says now, so data
 * that changed meanwhile wins. Bound to nothing, it goes back to what it showed. Bound to a local value, it is left alone:
 * the composition owns that value.
 */
export function followPress(event: Event, run: Promise<boolean>, gone: () => boolean): void {
  const element = event.composedPath()[0];
  if (element === undefined || !controls.has(element) || event.type !== 'change' || !(event instanceof CustomEvent)) return;
  const control = element as TurnsOver;
  const mates = control.mates?.();
  const sent = (event.detail as { readonly value?: unknown } | null)?.value;
  // A radio sends its own value, so what is on is the radio itself.
  const value = mates === undefined ? sent : control;
  const all = mates ?? [control];
  const held = all.map(one => pressed.get(one)).find(one => one !== undefined && one.out > 0) ?? { out: 0, good: undefined };
  for (const one of all) pressed.set(one, held);
  if (held.out === 0) held.good = typeof sent === 'boolean' ? !sent : control.earlier;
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
    for (const one of control.mates?.() ?? [control]) showSaid(one, mates === undefined ? held.good : one === held.good);
    control.dispatchEvent(new CustomEvent(PUT_BACK, { bubbles: true, composed: true }));
  });
}
