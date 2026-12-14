import { IrBlock, reflect } from './base.ts';

const STICKS = ['top', 'bottom'] as const;

/** The edge the bar holds to, with a rule on the side facing the page. */
const STICK_CLASSES: Readonly<Record<(typeof STICKS)[number], string>> = {
  top: 'ir:[inset-block-start:0] ir:[border-block-end-width:var(--rule-width)]',
  bottom: 'ir:[inset-block-end:0] ir:[border-block-start-width:var(--rule-width)]',
};

/**
 * `ir-bar`: a bar fixed to the top or the bottom of the page while the rest scrolls. Props: `stick`, `padding`, `paddinginline`,
 * `paddingblock`. Slot: `body` (its children).
 *
 * It sits in the product's fixed stacking order: above the page, below badges, drawers, dialogs and toasts. It tells the page how much
 * room it takes (`--ir-bar-top` or `--ir-bar-bottom`, which the page's scroll padding reads), so a control that gets focus is
 * never hidden under it. A page may have one bar on each edge, and the check refuses two on the same edge.
 */
export class IrBar extends IrBlock {
  // It follows the page while it is on it, and lets go when it leaves, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  static readonly observedAttributes = ['stick', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare stick: string;

  #watch: ResizeObserver | undefined;
  #edge: (typeof STICKS)[number] = 'top';

  protected override update(): void {
    this.#release();
    this.#edge = this.choice('stick', STICKS, 'top');
    this.paint(`ir:sticky ir:ir-layer-sticky ir:flex ir:min-w-0 ir:flex-wrap ir:items-center ir:border-solid ir:border-ir-line ir:bg-ir-surface ir-gap-3 ${STICK_CLASSES[this.#edge]} ${this.space(['padding', 'paddinginline', 'paddingblock']) || 'ir:px-ir-4 ir:py-ir-2'}`);
    if (typeof ResizeObserver === 'function') {
      this.#watch = new ResizeObserver(() => this.#tell());
      this.#watch.observe(this);
    }
    this.#tell();
  }

  disconnectedCallback(): void {
    this.#release();
  }

  /** Tells the page how much room the bar takes on its edge. */
  #tell(): void {
    document.documentElement.style.setProperty(`--ir-bar-${this.#edge}`, `${Math.ceil(this.getBoundingClientRect().height)}px`);
  }

  /** Gives the room back when the bar leaves or moves to the other edge. */
  #release(): void {
    this.#watch?.disconnect();
    this.#watch = undefined;
    document.documentElement.style.removeProperty(`--ir-bar-${this.#edge}`);
  }
}

reflect(IrBar);
