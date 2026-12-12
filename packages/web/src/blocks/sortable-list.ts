import { IrBlock, reflect } from './base.ts';
import { blockTag } from './register.ts';

/**
 * `ir-sortable-list`: a list a person can put in order. Text slots: `label`, `moveuplabel`, `movedownlabel`, `positionlabel`,
 * `oflabel` (all required). Slot: `items` (one block for each item). Event: `reorder` with `{ from, to }`.
 *
 * There are three ways to move an item, and none of them needs dragging (WCAG 2.5.7): the move up and move down buttons beside
 * each item, Alt with the Up or Down key while the item or one of its controls has focus, and pulling the item with a pointer.
 * After each move a hidden live region says where the item went, such as "Position 2 of 5", and focus stays where it was.
 * With no label, or without the four words the buttons and the update need, nothing is drawn.
 */
export class IrSortableList extends IrBlock {
  static readonly observedAttributes = ['label', 'moveuplabel', 'movedownlabel', 'positionlabel', 'oflabel'] as const;

  declare label: string;
  declare moveuplabel: string;
  declare movedownlabel: string;
  declare positionlabel: string;
  declare oflabel: string;

  #list: HTMLElement | undefined;
  #voice: HTMLElement | undefined;
  #watch: MutationObserver | undefined;

  protected override update(): void {
    const missing = ['label', 'moveuplabel', 'movedownlabel', 'positionlabel', 'oflabel'].find(name => (this.getAttribute(name) ?? '') === '');
    if (missing !== undefined) {
      this.#list?.remove();
      this.#list = undefined;
      this.dataset.irMissing = missing;
      return;
    }
    delete this.dataset.irMissing;
    this.paint('block min-w-0');
    if (this.#list === undefined) this.#build();
    this.#list?.setAttribute('aria-label', this.getAttribute('label') ?? '');
    this.#adopt();
    this.#refresh();
    if (this.#watch === undefined && typeof MutationObserver === 'function') {
      this.#watch = new MutationObserver(() => {
        this.#adopt();
        this.#refresh();
      });
      this.#watch.observe(this, { childList: true });
    }
  }

  /** The list, its keys, its pointer pull and the hidden place that speaks. */
  #build(): void {
    const list = document.createElement('div');
    list.setAttribute('role', 'list');
    list.className = 'flex min-w-0 flex-col ir-gap-2';
    list.addEventListener('keydown', event => {
      if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
      const item = event.target instanceof Element ? event.target.closest('[data-ir-item]') : null;
      if (!(item instanceof HTMLElement)) return;
      event.preventDefault();
      this.#step(item, event.key === 'ArrowUp' ? -1 : 1);
    });
    this.#pull(list);
    this.#list = list;
    this.prepend(list);
    const voice = document.createElement(blockTag('announce'));
    voice.setAttribute('urgency', 'polite');
    this.#voice = voice;
    this.append(voice);
  }

  /** Wraps each block the page gave in an item with its two buttons. */
  #adopt(): void {
    const list = this.#list;
    if (list === undefined) return;
    for (const child of [...this.children]) {
      if (child === list || child === this.#voice || !(child instanceof HTMLElement)) continue;
      const item = document.createElement('div');
      item.setAttribute('role', 'listitem');
      item.setAttribute('data-ir-item', '');
      item.className = 'flex min-w-0 items-center ir-gap-2 touch-pan-x';
      const body = document.createElement('div');
      body.className = 'min-w-0 flex-1';
      body.append(child);
      const up = document.createElement(blockTag('icon-button'));
      // The page's icon set has one arrow, pointing down. The up button turns it over.
      up.setAttribute('icon', 'down');
      up.classList.add('[&_svg]:rotate-180');
      up.setAttribute('density', 'compact');
      up.setAttribute('data-ir-move', 'up');
      up.addEventListener('press', () => this.#step(item, -1));
      const down = document.createElement(blockTag('icon-button'));
      down.setAttribute('icon', 'down');
      down.setAttribute('density', 'compact');
      down.setAttribute('data-ir-move', 'down');
      down.addEventListener('press', () => this.#step(item, 1));
      item.append(body, up, down);
      list.append(item);
    }
  }

  /** The buttons name their item, and the first has nothing above it and the last nothing below. */
  #refresh(): void {
    const items = this.#items();
    for (const [place, item] of items.entries()) {
      const words = (item.querySelector(':scope > div')?.textContent ?? '').trim();
      for (const [way, key] of [['up', 'moveuplabel'], ['down', 'movedownlabel']] as const) {
        const button = item.querySelector(`[data-ir-move=${way}]`);
        if (!(button instanceof HTMLElement)) continue;
        button.setAttribute('label', `${this.getAttribute(key) ?? ''} ${words}`.trim());
        const edge = way === 'up' ? place === 0 : place === items.length - 1;
        button.classList.toggle('invisible', edge);
        button.toggleAttribute('inert', edge);
      }
    }
  }

  #items(): HTMLElement[] {
    return [...(this.#list?.children ?? [])].filter((one): one is HTMLElement => one instanceof HTMLElement);
  }

  /** Moves one item one place, keeping focus on the control that was used. */
  #step(item: HTMLElement, by: -1 | 1): void {
    const from = this.#items().indexOf(item);
    this.#move(from, from + by);
  }

  /** Puts the item at `from` where `to` is, says so aloud, and raises `reorder`. */
  #move(from: number, to: number): void {
    const items = this.#items();
    const item = items[from];
    if (item === undefined || to < 0 || to >= items.length || to === from) return;
    const kept = this.ownerDocument.activeElement;
    const target = items[to];
    if (target === undefined) return;
    if (to > from) target.after(item);
    else target.before(item);
    this.#refresh();
    if (kept instanceof HTMLElement && !item.contains(kept)) kept.focus();
    else if (kept instanceof HTMLElement && kept.hasAttribute('inert')) item.querySelector<HTMLElement>('button:not([inert] *)')?.focus();
    // The words change after the block is on the page, so a screen reader hears the change.
    this.#voice?.setAttribute('text', `${this.getAttribute('positionlabel') ?? ''} ${to + 1} ${this.getAttribute('oflabel') ?? ''} ${items.length}`);
    this.raise('reorder', { from, to });
  }

  /** Pulling an item with a pointer. It is a third way only: the buttons and the keys do the same. */
  #pull(list: HTMLElement): void {
    let held: HTMLElement | undefined;
    list.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !(event.target instanceof Element)) return;
      if (event.target.closest('button, a, input, select, textarea, [contenteditable]') !== null) return;
      const item = event.target.closest('[data-ir-item]');
      if (!(item instanceof HTMLElement)) return;
      held = item;
      item.classList.add('opacity-70');
      item.setPointerCapture?.(event.pointerId);
    });
    const drop = (event: PointerEvent): void => {
      if (held === undefined) return;
      const item = held;
      held = undefined;
      item.classList.remove('opacity-70');
      const items = this.#items();
      const from = items.indexOf(item);
      // The place whose middle the pointer is nearest to.
      let to = from;
      let best = Number.POSITIVE_INFINITY;
      for (const [place, other] of items.entries()) {
        const box = other.getBoundingClientRect();
        const away = Math.abs(event.clientY - (box.top + box.height / 2));
        if (away < best) {
          best = away;
          to = place;
        }
      }
      this.#move(from, to);
    };
    list.addEventListener('pointerup', drop);
    list.addEventListener('pointercancel', () => {
      held?.classList.remove('opacity-70');
      held = undefined;
    });
  }
}

reflect(IrSortableList);
