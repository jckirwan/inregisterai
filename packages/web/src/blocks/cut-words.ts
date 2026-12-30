import { behaviour as anchorPosition } from '../behaviours/anchor-position.ts';
import type { Attached, BehaviourContext } from '../behaviours/behaviour.ts';
import { TIP_LOOK } from './floating.ts';
import { readTime } from './hold.ts';
import { madeIn } from './root.ts';

/** How long a pointer rests before the note shows when the brand does not say (`--tip-wait`), as a tooltip does. */
const WAIT = 300;
/** A cell whose words are cut at the width of its column (0118), with the ring it draws when the keyboard is on it. */
export const CUT = 'ir:ir-cut ir:ir-focus-inset';
const CELL = '.ir\\:ir-cut';
const CONTROL = 'a, button, input, select, textarea, summary, [contenteditable]';

/** The words a cell cuts, in full, or nothing when they all show. Words only a screen reader hears are left out. */
function cutWords(cell: Element): string {
  const parts = [...cell.querySelectorAll('p, a')].filter(part => part.scrollWidth > part.clientWidth && part.parentElement?.closest('p, a') === null);
  return parts
    .map(part => {
      const copy = part.cloneNode(true) as Element;
      for (const unseen of copy.querySelectorAll('.ir\\:sr-only')) unseen.remove();
      return copy.textContent?.trim() ?? '';
    })
    .join(' ');
}

/**
 * Shows the full words of a cut cell in a note over the page, as a tooltip's note is drawn, so no row changes height and nothing
 * moves under a press (0118). It shows when a mouse rests on the cell, when the keyboard is on the cell or a control in it, and
 * when a finger or a pen touches the cell's words. It stays while the pointer is on the cell or the note, and Escape or a press
 * elsewhere puts it away (WCAG 1.4.13). The cell already says every word, so a screen reader passes the note over.
 *
 * A cell with no control in it is reached through one Tab stop for the whole table, made when the keyboard comes to the box the
 * table scrolls in and only while something is cut. Up and Down go from one such cell to the next.
 */
export class CutWords {
  readonly #host: HTMLElement;
  #note: HTMLElement | undefined;
  /** The cell whose words are shown, and what places the note while they are. */
  #cell: Element | undefined;
  #place: Attached | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(host: HTMLElement) {
    this.#host = host;
    host.addEventListener('pointerover', event => this.#over(event));
    host.addEventListener('pointerleave', event => event.pointerType === 'touch' || this.#later(this.#focused()));
    host.addEventListener('click', event => this.#touched(event));
    host.addEventListener('focusin', event => this.#entered(event.target as Element));
    host.addEventListener('focusout', () => this.show(undefined));
    host.addEventListener('keydown', event => this.#moved(event));
  }

  /** The cut cell the keyboard is on, or in. */
  #focused(): Element | undefined {
    const at = this.#host.querySelector(':focus-visible');
    return at?.closest(CELL) ?? undefined;
  }

  #later(cell: Element | undefined): void {
    clearTimeout(this.#timer);
    if (cell === this.#cell) return;
    this.#timer = setTimeout(() => this.show(cell), readTime(getComputedStyle(this.#host).getPropertyValue('--tip-wait')) ?? WAIT);
  }

  #over(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;
    if (this.#note?.contains(event.target as Node)) clearTimeout(this.#timer);
    else this.#later((event.target as Element).closest(CELL) ?? this.#focused());
  }

  /** A mouse has already rested on the words, so only a finger or a pen asks by a press. A control in the cell keeps its press. */
  #touched(event: Event): void {
    const kind = (event as PointerEvent).pointerType;
    const pressed = event.target as Element;
    if ((kind !== 'touch' && kind !== 'pen') || pressed.closest(CONTROL) !== null) return;
    const cell = pressed.closest(CELL) ?? undefined;
    this.show(cell === this.#cell ? undefined : cell);
  }

  #entered(target: Element): void {
    if (target.getAttribute('role') === 'region' && target.parentElement === this.#host) this.#stop(this.#stops()[0]);
    if (target.matches(':focus-visible')) this.show(target.closest(CELL) ?? undefined, true);
  }

  /** The cells whose words are cut and that hold nothing else to stop at. */
  #stops(): HTMLElement[] {
    return [...this.#host.querySelectorAll<HTMLElement>(CELL)].filter(cell => cell.querySelector(CONTROL) === null && cutWords(cell) !== '');
  }

  /** Makes one cell the table's stop for its cut words, and no other. */
  #stop(cell: HTMLElement | undefined): void {
    for (const old of this.#host.querySelectorAll(`${CELL}[data-ir-stop]`)) {
      if (old === cell) continue;
      old.removeAttribute('tabindex');
      old.removeAttribute('data-ir-stop');
    }
    if (cell === undefined) return;
    cell.tabIndex = 0;
    cell.dataset['irStop'] = '';
  }

  #moved(event: KeyboardEvent): void {
    const at = event.target as HTMLElement;
    const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (by === 0 || at.dataset['irStop'] === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    const stops = this.#stops();
    const next = stops[stops.indexOf(at) + by];
    if (next === undefined) return;
    event.preventDefault();
    next.tabIndex = 0;
    next.focus();
    this.#stop(next);
  }

  readonly #away = (event: Event): void => {
    if (event instanceof KeyboardEvent ? event.key === 'Escape' : !madeIn(event, this.#cell)) this.show(undefined);
  };

  /** Shows a cell's words, or puts the note away. Shown for the keyboard, it lets a press through to what is under it. */
  show(cell: Element | undefined, keyboard = false): void {
    clearTimeout(this.#timer);
    const words = cell === undefined ? '' : cutWords(cell);
    const open = words !== '';
    if (!open && this.#place === undefined) return;
    if (this.#note === undefined) {
      this.#note = document.createElement('div');
      this.#note.className = `${TIP_LOOK} ir:rounded-(--tip-radius) ir:font-ir-body ir:text-start ir:wrap-anywhere`;
      this.#note.dataset['irWordsNote'] = '';
      this.#note.setAttribute('aria-hidden', 'true');
      this.#note.setAttribute('popover', 'manual');
    }
    const note = this.#note;
    if (open) note.textContent = words;
    note.hidden = !open;
    if (note.parentElement !== this.#host) this.#host.append(note);
    note.style.setProperty('pointer-events', keyboard ? 'none' : 'auto');
    // The one part of a behaviour's context that placing reads: where it is, and which way its language runs.
    const context: Pick<BehaviourContext, 'element' | 'controlOf' | 'rightToLeft'> = { element: note, controlOf: part => part, rightToLeft: () => getComputedStyle(this.#host).direction === 'rtl' };
    const place = this.#place ?? anchorPosition.attach(context as BehaviourContext);
    place.update({ anchor: open ? cell : this.#cell, side: 'above', align: 'start', gap: 'tip', active: open });
    if (!open) place.detach();
    this.#place = open ? place : undefined;
    this.#cell = open ? cell : undefined;
    const tell = open ? document.addEventListener.bind(document) : document.removeEventListener.bind(document);
    for (const type of ['keydown', 'pointerdown']) tell(type, this.#away, true);
  }
}
