import { IrBlock, reflect } from './base.ts';
import { blockTag } from './register.ts';
import { focusedIn } from './root.ts';

const WORDS = ['label', 'moveuplabel', 'movedownlabel', 'positionlabel', 'oflabel'] as const;

let counter = 0;

/**
 * `ir-sortable-list`: a list a person can put in order. Text slots: `label`, `moveuplabel`, `movedownlabel`, `positionlabel`,
 * `oflabel` (all required). Prop: `movetap` (a step of the tap scale, the least size of its move buttons alone; without it they
 * are drawn compact). Slot: `items` (one block for each item). Event: `reorder` with `{ from, to, order }`. Children: `free`.
 *
 * The block never moves or wraps the blocks it was given. Each child is a list item (`role="listitem"`) where it already stands,
 * the way `list` does it. The list itself is a small empty node of the block's own that owns the children with `aria-owns`: a list may
 * only hold list items, and the block's buttons stand beside the children, so the block itself cannot carry the list role. The block draws its own move up and move down buttons
 * beside each child, and sets the shown order with a flex-like `order` on every child and its buttons. A framework that owns the
 * children can add, remove and reorder them.
 *
 * Three ways to move an item, and none of them needs dragging (WCAG 2.5.7): the buttons, Alt with the Up or Down key while the
 * item or one of its buttons has focus, and pulling the item with a pointer. After each move a hidden live region says where the
 * item went, such as "Position 2 of 5", counted in the shown order, and focus stays on the control that was used.
 *
 * Reading and Tab order follow the shown order, not the order in the page's markup:
 * - The block's own buttons are the block's to move, so they are kept in the document in the shown order. Tab follows them.
 * - A screen reader is given the shown order with `aria-owns` on the list node (the items, in the shown order) and on each item
 *   (its own buttons). The page's children are not moved to do this.
 * - A child that holds a control of its own (a link, a field) keeps its place in the page's markup, so Tab reaches that control in
 *   the page's order. Items should hold words, not controls.
 *
 * `reorder` says the order the person chose: `order` lists the children's places in the page's markup, in the shown order. The page
 * keeps its own list in step and draws the children in that order. When the page draws the children in a new order, the block follows
 * it. With no page keeping the order, the block's own order stays as shown.
 */
export class IrSortableList extends IrBlock {
  static readonly observedAttributes = [...WORDS, 'movetap'] as const;

  declare label: string;
  declare moveuplabel: string;
  declare movedownlabel: string;
  declare positionlabel: string;
  declare oflabel: string;
  declare movetap: string;

  /** The page's children in the shown order. */
  #shown: HTMLElement[] = [];
  /** The page's children in the order the markup had them when last looked at. */
  #seen: HTMLElement[] = [];
  /** The block's own buttons for each child. */
  readonly #controls = new Map<HTMLElement, HTMLElement>();
  #voice: HTMLElement | undefined;
  /** The list as a screen reader finds it: an empty node of the block's own that owns the children, in the shown order. */
  #list: HTMLElement | undefined;
  #wired = false;

  protected override update(): void {
    const missing = WORDS.find(name => (this.getAttribute(name) ?? '') === '');
    if (missing !== undefined) {
      this.#clear();
      this.dataset.irMissing = missing;
      return;
    }
    delete this.dataset.irMissing;
    this.paint('ir:relative ir:grid ir:min-w-0 ir:grid-cols-[minmax(0,1fr)_auto] ir:items-center ir-gap-2 ir:[&>[data-ir-kid]]:col-start-1 ir:[&>[data-ir-kid]]:min-w-0 ir:[&>[data-ir-controls]]:col-start-2 ir:[&>[data-ir-controls]]:flex ir:[&>[data-ir-held]]:opacity-70');
    this.removeAttribute('role');
    this.#list ??= this.#makeList();
    this.#list.setAttribute('aria-label', this.getAttribute('label') ?? '');
    if (!this.#wired) {
      this.#wired = true;
      this.#keys();
      this.#pull();
    }
    this.#sync();
    this.watchChildren(() => this.#sync());
  }

  /** Takes away what the block drew, and what it put on the children. */
  #clear(): void {
    for (const controls of this.#controls.values()) controls.remove();
    this.#controls.clear();
    this.#voice?.remove();
    this.#voice = undefined;
    for (const kid of this.#seen) {
      for (const name of ['data-ir-kid', 'aria-owns']) kid.removeAttribute(name);
      kid.style.order = '';
    }
    this.#shown = [];
    this.#seen = [];
    this.#list?.remove();
    this.#list = undefined;
  }

  /** The page's own children: every child that is not something the block drew. */
  #kids(): HTMLElement[] {
    return [...this.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.dataset['irOwn'] === undefined);
  }

  /** Follows the page's children, then draws the shown order. */
  #sync(): void {
    const kids = this.#kids();
    const alive = new Set(kids);
    for (const [kid, controls] of this.#controls) {
      if (alive.has(kid)) continue;
      controls.remove();
      this.#controls.delete(kid);
    }
    const known = kids.filter(kid => this.#seen.includes(kid));
    const before = this.#seen.filter(kid => alive.has(kid));
    const redrawn = known.some((kid, place) => kid !== before[place]);
    if (redrawn) {
      // The page drew its children in a new order, so that is the order shown.
      this.#shown = kids;
    } else {
      const shown = this.#shown.filter(kid => alive.has(kid));
      for (const [place, kid] of kids.entries()) {
        if (shown.includes(kid)) continue;
        const behind = kids[place - 1];
        const at = behind === undefined ? -1 : shown.indexOf(behind);
        shown.splice(at + 1, 0, kid);
      }
      this.#shown = shown;
    }
    this.#seen = kids;
    this.#draw();
  }

  /** Gives every child its role and place, and every child its buttons, and puts the buttons in the shown order. */
  #draw(): void {
    const shown = this.#shown;
    for (const [place, kid] of shown.entries()) {
      kid.setAttribute('data-ir-kid', '');
      if (kid.getAttribute('role') !== 'listitem') kid.setAttribute('role', 'listitem');
      if (kid.id === '') kid.id = `ir-sortable-${++counter}`;
      const controls = this.#controls.get(kid) ?? this.#make(kid);
      const order = { kid: String(place * 2), controls: String(place * 2 + 1) };
      if (kid.style.order !== order.kid) kid.style.setProperty('order', order.kid, 'important');
      if (controls.style.order !== order.controls) controls.style.setProperty('order', order.controls, 'important');
      kid.setAttribute('aria-owns', controls.id);
      const words = (kid.textContent ?? '').trim();
      for (const [way, key] of [['up', 'moveuplabel'], ['down', 'movedownlabel']] as const) {
        const button = controls.querySelector(`[data-ir-move=${way}]`);
        if (!(button instanceof HTMLElement)) continue;
        // A `movetap` step is the buttons' own least size, so they are drawn at that size and not compact (the two fight).
        if ((this.getAttribute('movetap') ?? '') === '') button.setAttribute('density', 'compact');
        else button.removeAttribute('density');
        this.passSetting(button, 'movetap', 'tap');
        button.setAttribute('label', `${this.getAttribute(key) ?? ''} ${words}`.trim());
        const edge = way === 'up' ? place === 0 : place === shown.length - 1;
        button.classList.toggle('ir:invisible', edge);
        button.toggleAttribute('inert', edge);
      }
    }
    // The screen reader's order is the shown order.
    this.#list?.setAttribute('aria-owns', shown.map(kid => kid.id).join(' '));
    // So is Tab's: the buttons are the block's own, so they stand in the document in the shown order.
    const wanted = shown.map(kid => this.#controls.get(kid)).filter((one): one is HTMLElement => one !== undefined);
    const own = [...this.children].filter(child => wanted.includes(child as HTMLElement));
    if (wanted.some((controls, place) => controls !== own[place])) {
      const kept = focusedIn(this);
      for (const controls of wanted) this.append(controls);
      this.#refocus(kept);
    }
  }

  /**
   * The list a screen reader finds. A list may only hold list items, and the block's buttons stand beside the children inside the
   * block, so the block itself is not the list. This empty node of its own is, and it owns the children (`aria-owns`) in the shown order.
   */
  #makeList(): HTMLElement {
    const list = document.createElement('div');
    list.setAttribute('data-ir-own', '');
    list.setAttribute('role', 'list');
    list.className = 'ir:absolute ir:size-0 ir:overflow-hidden';
    this.prepend(list);
    return list;
  }

  /** The two buttons for one child. */
  #make(kid: HTMLElement): HTMLElement {
    const controls = document.createElement('div');
    controls.setAttribute('data-ir-own', '');
    controls.setAttribute('data-ir-controls', '');
    controls.id = `ir-sortable-${++counter}`;
    const up = document.createElement(blockTag('icon-button'));
    // The page's icon set has one arrow, pointing down. The up button turns it over.
    up.setAttribute('icon', 'down');
    up.classList.add('ir:[&_svg]:rotate-180');
    up.setAttribute('data-ir-move', 'up');
    up.addEventListener('press', () => this.#step(kid, -1));
    const down = document.createElement(blockTag('icon-button'));
    down.setAttribute('icon', 'down');
    down.setAttribute('data-ir-move', 'down');
    down.addEventListener('press', () => this.#step(kid, 1));
    controls.append(up, down);
    this.append(controls);
    this.#controls.set(kid, controls);
    if (this.#voice === undefined) {
      const voice = document.createElement(blockTag('announce'));
      voice.setAttribute('data-ir-own', '');
      voice.setAttribute('urgency', 'polite');
      this.#voice = voice;
      this.append(voice);
    }
    return controls;
  }

  /** Puts focus back where it was, or on the other button of the same item when that one is out of reach at an end. */
  #refocus(kept: Element | null): void {
    if (!(kept instanceof HTMLElement) || !kept.isConnected) return;
    const reach = kept.closest('[inert]') === null ? kept : kept.closest('[data-ir-controls]')?.querySelector<HTMLElement>('[data-ir-move]:not([inert])');
    const target = reach instanceof HTMLElement ? (reach.querySelector<HTMLElement>('button') ?? reach) : undefined;
    if (target !== undefined && focusedIn(this) !== target) target.focus();
  }

  /** The child an event came from: the child itself, something inside it, or its buttons. */
  #kidOf(target: EventTarget | null): HTMLElement | undefined {
    if (!(target instanceof Element)) return undefined;
    const controls = target.closest('[data-ir-controls]');
    if (controls !== null) return [...this.#controls].find(([, own]) => own === controls)?.[0];
    return this.#shown.find(kid => kid.contains(target));
  }

  #keys(): void {
    this.addEventListener('keydown', event => {
      if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
      const kid = this.#kidOf(event.target);
      if (kid === undefined) return;
      event.preventDefault();
      this.#step(kid, event.key === 'ArrowUp' ? -1 : 1);
    });
  }

  #step(kid: HTMLElement, by: -1 | 1): void {
    const from = this.#shown.indexOf(kid);
    this.#move(from, from + by);
  }

  /** Puts the child at `from` where `to` is, says so aloud, and raises `reorder`. */
  #move(from: number, to: number): void {
    const shown = this.#shown;
    const kid = shown[from];
    if (kid === undefined || to < 0 || to >= shown.length || to === from) return;
    const kept = focusedIn(this);
    shown.splice(from, 1);
    shown.splice(to, 0, kid);
    this.#draw();
    this.#refocus(kept);
    // The words change after the block is on the page, so a screen reader hears the change.
    this.#voice?.setAttribute('text', `${this.getAttribute('positionlabel') ?? ''} ${to + 1} ${this.getAttribute('oflabel') ?? ''} ${shown.length}`);
    this.raise('reorder', { from, to, order: shown.map(one => this.#seen.indexOf(one)) });
  }

  /** Pulling a child with a pointer. It is a third way only: the buttons and the keys do the same. */
  #pull(): void {
    let held: HTMLElement | undefined;
    this.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !(event.target instanceof Element)) return;
      if (event.target.closest('button, a, input, select, textarea, [contenteditable]') !== null) return;
      const kid = this.#kidOf(event.target);
      if (kid === undefined) return;
      held = kid;
      kid.setAttribute('data-ir-held', '');
      kid.setPointerCapture?.(event.pointerId);
    });
    this.addEventListener('pointerup', event => {
      if (held === undefined) return;
      const kid = held;
      held = undefined;
      kid.removeAttribute('data-ir-held');
      const from = this.#shown.indexOf(kid);
      // The place whose middle the pointer is nearest to.
      let to = from;
      let best = Number.POSITIVE_INFINITY;
      for (const [place, other] of this.#shown.entries()) {
        const box = other.getBoundingClientRect();
        const away = Math.abs(event.clientY - (box.top + box.height / 2));
        if (away < best) {
          best = away;
          to = place;
        }
      }
      this.#move(from, to);
    });
    this.addEventListener('pointercancel', () => {
      held?.removeAttribute('data-ir-held');
      held = undefined;
    });
  }
}

reflect(IrSortableList);
