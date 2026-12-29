import { behaviour as anchorPosition } from '../behaviours/anchor-position.ts';
import type { Attached, BehaviourContext } from '../behaviours/behaviour.ts';
import { TIP_LOOK } from './floating.ts';
import { readTime } from './hold.ts';
import { holdsFocus } from './root.ts';

/** How long the box waits under a resting pointer when the brand does not say (`--tip-wait`), as a tooltip does. */
const WAIT = 300;

/**
 * The reason of a disabled control shown on request: a button drawn as its icon alone (0103), or any control where the brand
 * says `--reason-place: request` (0120). It is tied to the control for a screen reader as any reason is, shown or not. It is drawn
 * as a tooltip's note is, under the control, since a tooltip opens above it: at once on focus and on a touch press, and after the
 * brand's `--tip-wait` under a resting pointer. It stays while the pointer is on the control or on the box, and while the control
 * has focus. Escape puts it away, and so does a press elsewhere (WCAG 1.4.13).
 */
export class ReasonTip {
  readonly #host: HTMLElement;
  readonly note: HTMLElement;
  readonly #anchor: () => HTMLElement | null;
  /** What places the box, while it is open. It listens to the page, so a closed box holds nothing. */
  #place: Attached | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(host: HTMLElement, note: HTMLElement, anchor: () => HTMLElement | null) {
    this.#host = host;
    this.note = note;
    this.#anchor = anchor;
    note.className = `${TIP_LOOK} ir:rounded-(--tip-radius) ir:font-ir-body ir:text-start`;
    note.setAttribute('role', 'tooltip');
    note.setAttribute('popover', 'manual');
    note.hidden = true;
    for (const [type, run] of this.#heard) host.addEventListener(type, run);
  }

  readonly #heard: readonly (readonly [string, (event: Event) => void])[] = [
    // Over what the block drew, not the empty room beside it: a field is as wide as its line.
    ['pointerover', event => (event as PointerEvent).pointerType === 'touch' || this.#emptyRoom(event.target) || this.#later(true)],
    ['pointerleave', event => (event as PointerEvent).pointerType === 'touch' || holdsFocus(this.#host) || this.#later(false)],
    ['pointerdown', event => (event as PointerEvent).pointerType !== 'touch' || this.#show(true)],
    ['focusin', () => this.#show(true)],
    ['focusout', () => this.#show(false)],
  ];

  /** The room beside what the block drew. A slider that is off takes no pointer of its own, so there the block is the slider. */
  #emptyRoom(target: EventTarget | null): boolean {
    const anchor = this.#anchor();
    return target === this.#host && anchor !== null && getComputedStyle(anchor).pointerEvents !== 'none';
  }

  readonly #away = (event: Event): void => {
    if (event instanceof KeyboardEvent ? event.key === 'Escape' : !this.#host.contains(event.target as Node)) this.#show(false);
  };

  #later(open: boolean): void {
    clearTimeout(this.#timer);
    if (open === (this.#place !== undefined)) return;
    this.#timer = setTimeout(() => this.#show(open), readTime(getComputedStyle(this.#host).getPropertyValue('--tip-wait')) ?? WAIT);
  }

  /** Puts the box away, as before the block moves it. */
  close(): void {
    this.#show(false);
  }

  #show(open: boolean): void {
    clearTimeout(this.#timer);
    if (open === (this.#place !== undefined)) return;
    this.note.hidden = !open;
    // The one part of a behaviour's context that placing reads: where it is, and which way its language runs.
    const context: Pick<BehaviourContext, 'element' | 'controlOf' | 'rightToLeft'> = { element: this.note, controlOf: part => part, rightToLeft: () => getComputedStyle(this.#host).direction === 'rtl' };
    const place = this.#place ?? anchorPosition.attach(context as BehaviourContext);
    const anchor = this.#anchor();
    place.update({ anchor, side: 'below', align: anchor?.localName === 'button' ? 'center' : 'start', gap: 'tip', active: open });
    if (!open) place.detach();
    this.#place = open ? place : undefined;
    const tell = open ? document.addEventListener.bind(document) : document.removeEventListener.bind(document);
    for (const type of ['keydown', 'pointerdown']) tell(type, this.#away, true);
  }

  /** Lets go of the control: its reason went, or it is in a line again. */
  stop(): undefined {
    this.#show(false);
    for (const [type, run] of this.#heard) this.#host.removeEventListener(type, run);
    for (const name of ['role', 'popover', 'hidden', 'style', 'data-ir-side']) this.note.removeAttribute(name);
  }
}
