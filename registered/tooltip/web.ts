// A company would import this from the product's package ("@inregister/web/block"). This folder sits beside the product in one repository, so it reaches the same file by path.
import { IrBlock, reflect } from '../../packages/web/src/blocks/base.ts';

let made = 0;

/** How long the note stays after the pointer leaves, in milliseconds: long enough to cross the gap onto it. */
const LEAVE_DELAY = 300;

const FOCUSABLE = 'button, a[href], input, select, textarea, summary, [tabindex]';

/** How the note looks. Every value is a brand setting. */
const TIP_LOOK = 'ir:ir-motion-overlay ir:m-0 ir:w-max ir:max-w-[min(20rem,calc(100vw-var(--space-4)*2))] ir:rounded-ir-control ir:border-0 ir:bg-(--tip-surface) ir:px-ir-2 ir:py-ir-1 ir:font-ir-body ir:text-ir-size-small ir:text-(--tip-text)';

/** Placed by the browser, above what it describes, and below when there is no room above. */
const ANCHORED = 'ir:my-ir-1 ir:[position-area:block-start] ir:[position-try-fallbacks:flip-block]';

/** Placed by the script below, for a browser that cannot tie one box to another yet. */
const MEASURED = 'ir:inset-auto';

/** For a browser with no top layer for small notes: the note sits just above the block, inside the page. */
const IN_PAGE = 'ir:absolute ir:bottom-full ir:start-0 ir:z-10';

/**
 * `ir-tooltip`: a short note that shows while its trigger is pointed at or has keyboard focus.
 * Text slot: `text` (required). Slot: `trigger` (its children, one block).
 *
 * This block is registered from outside the product, the way a company registers its own.
 *
 * The note is a plain box with the `popover` attribute, so the browser lifts it above everything else.
 * Where the browser can tie one box to another (CSS anchor positioning) it also places the note.
 * Elsewhere a few lines of script measure and place it. Escape puts it away. The note is tied to the
 * trigger with `aria-describedby`, so a screen reader reads it after the trigger's own name.
 * The note stays 300 ms after the pointer leaves, so the pointer can move onto it (it is hoverable). The note takes words only, so it can never hold something to press. With no text nothing is added.
 */
export class IrTooltip extends IrBlock {
  static readonly observedAttributes = ['text'] as const;

  declare text: string;

  #tip: HTMLElement | undefined;
  #shown = false;
  #wired = false;
  #leave: ReturnType<typeof setTimeout> | undefined;
  readonly #onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') this.#hide();
  };

  disconnectedCallback(): void {
    this.#hide();
  }

  protected override update(): void {
    this.paint('ir:relative ir:inline-block');
    const text = this.getAttribute('text') ?? '';
    if (text === '') {
      this.#hide();
      // The note is taken out but kept, so the same element comes back with the words (0053, answer 1).
      this.#tip?.remove();
      this.dataset.irMissing = 'text';
      return;
    }
    delete this.dataset.irMissing;
    const tip = this.#tip ?? this.#build();
    if (tip.parentElement !== this) this.append(tip);
    tip.textContent = text;
    this.#wire();
    // The trigger draws itself after this block does, so it is tied to the note a moment later.
    queueMicrotask(() => this.#tie());
  }

  #build(): HTMLElement {
    const tip = document.createElement('div');
    tip.id = `ir-tooltip-${(made += 1)}`;
    tip.setAttribute('role', 'tooltip');
    const layered: unknown = Reflect.get(tip, 'showPopover');
    if (typeof layered === 'function') {
      tip.setAttribute('popover', 'manual');
      const anchored = CSS.supports('anchor-name', '--ir-tip');
      tip.className = `${TIP_LOOK} ${anchored ? ANCHORED : MEASURED}`;
      if (anchored) tip.style.setProperty('position-anchor', `--${tip.id}`);
    } else {
      tip.className = `${TIP_LOOK} ${IN_PAGE}`;
      tip.hidden = true;
    }
    this.#tip = tip;
    return tip;
  }

  #wire(): void {
    if (this.#wired) return;
    this.#wired = true;
    this.addEventListener('pointerenter', () => {
      this.#cancelLeave();
      this.#show();
    });
    // The note stays a moment after the pointer leaves, so a pointer can cross the small gap onto the note (WCAG 1.4.13, hoverable).
    this.addEventListener('pointerleave', () => {
      this.#cancelLeave();
      this.#leave = setTimeout(() => this.#hide(), LEAVE_DELAY);
    });
    this.addEventListener('focusin', () => this.#show());
    this.addEventListener('focusout', () => this.#hide());
  }

  /** The thing a person points at or tabs to: the first control inside the trigger, or the trigger itself. */
  #trigger(): Element | undefined {
    const inside = [...this.querySelectorAll(FOCUSABLE)].find(element => this.#tip?.contains(element) !== true);
    return inside ?? [...this.children].find(child => child !== this.#tip);
  }

  /** The block the page put in the `trigger` slot. The note is placed against it, not against this wrapper, which a row may stretch. */
  #held(): HTMLElement | undefined {
    return [...this.children].find((child): child is HTMLElement => child instanceof HTMLElement && child !== this.#tip);
  }

  #tie(): void {
    const tip = this.#tip;
    const trigger = this.#trigger();
    if (tip === undefined || trigger === undefined) return;
    if (tip.style.getPropertyValue('position-anchor') !== '') this.#held()?.style.setProperty('anchor-name', `--${tip.id}`);
    const ids = (trigger.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(id => id !== '');
    if (!ids.includes(tip.id)) trigger.setAttribute('aria-describedby', [...ids, tip.id].join(' '));
  }

  #show(): void {
    const tip = this.#tip;
    if (tip === undefined || this.#shown || !tip.isConnected) return;
    this.#tie();
    this.#shown = true;
    if (tip.hasAttribute('popover')) {
      tip.showPopover();
      if (tip.classList.contains(MEASURED)) this.#place(tip);
    } else {
      tip.hidden = false;
    }
    this.ownerDocument.addEventListener('keydown', this.#onKey);
  }

  #cancelLeave(): void {
    clearTimeout(this.#leave);
    this.#leave = undefined;
  }

  #hide(): void {
    this.#cancelLeave();
    const tip = this.#tip;
    if (tip === undefined || !this.#shown) return;
    this.#shown = false;
    this.ownerDocument.removeEventListener('keydown', this.#onKey);
    if (!tip.hasAttribute('popover')) tip.hidden = true;
    else if (tip.isConnected) tip.hidePopover();
  }

  /** Puts the note above the block, or below when there is no room, and keeps it on screen. Sizes come from the page as drawn. */
  #place(tip: HTMLElement): void {
    const around = (this.#held() ?? this).getBoundingClientRect();
    const own = tip.getBoundingClientRect();
    const gap = Number.parseFloat(getComputedStyle(tip).fontSize) / 3;
    const above = around.top - own.height - gap;
    const across = around.left + (around.width - own.width) / 2;
    const widest = this.ownerDocument.documentElement.clientWidth - own.width - gap;
    tip.style.setProperty('top', `${above >= 0 ? above : around.bottom + gap}px`);
    tip.style.setProperty('left', `${Math.max(gap, Math.min(across, widest))}px`);
  }
}

reflect(IrTooltip);
