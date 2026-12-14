import { IrBlock, reflect } from './base.ts';

const EMPHASES = ['normal', 'picked', 'plain', 'dashed', 'overlay'] as const;

const EMPHASIS_CLASSES: Readonly<Record<(typeof EMPHASES)[number], string>> = {
  normal: 'ir:ir-frame-card ir:bg-ir-raised',
  picked: 'ir:ir-frame-pick ir:bg-ir-pick-surface',
  plain: 'ir:ir-frame-tier ir:bg-ir-surface',
  dashed: 'ir:ir-frame-dashed ir:bg-ir-surface',
  // A panel that opens over the page, such as a popover's: the overlay's edge and surface, its motion in the top layer, and the
  // brand's overlay width, never wider than the screen less room on each side.
  overlay: 'ir:ir-frame-overlay ir:ir-motion-overlay ir:bg-ir-overlay ir:w-72 ir:max-w-[min(var(--overlay-width-max),calc(100vw-var(--space-4)*2))]',
};

const REACTS = ['none', 'lift'] as const;

/** How a card answers hover, focus and a press. Every look is a brand setting, in the `ir-card-lift` utility. */
const REACT_CLASSES: Readonly<Record<(typeof REACTS)[number], string>> = {
  none: '',
  lift: 'ir:ir-card-lift',
};

/**
 * `ir-card`: a framed surface that holds other blocks. Props: `emphasis`, `picked`. Slot: `body` (its children).
 *
 * A picked card is the one a person chose. It is drawn with the brand's own pick settings
 * (`--pick-surface` and `--pick-line`), whatever its emphasis.
 *
 * Its padding is the brand's fifth space, or less in a narrow place: a padding percentage is measured against the box
 * the card sits in, so a card squeezed into a small column keeps room for its words instead of pushing them out.
 *
 * Every card is a group (`ir-group`): a link or an icon inside it set with `cardhover` reacts when the card is hovered or something
 * in it has focus. With `react` set to `lift`, the card itself answers too: its edge, shadow and lift come from the brand's card
 * hover settings, timed by the brand's motion, and it does not move for a person who asked for less motion.
 *
 * With a `label` it is a named group to a screen reader (`role="group"`), such as the panel a popover opens. Without one it says
 * nothing of its own.
 */
export class IrCard extends IrBlock {
  static readonly observedAttributes = ['emphasis', 'picked', 'react', 'gap', 'padding', 'paddinginline', 'paddingblock', 'label'] as const;

  /** Whether the card named itself last time, so the group goes when the label does. */
  #named = false;

  declare emphasis: string;
  declare picked: string;
  declare react: string;
  declare gap: string;

  protected override update(): void {
    const picked = this.getAttribute('picked') === 'true';
    const emphasis = picked ? 'picked' : this.choice('emphasis', EMPHASES, 'normal');
    const react = this.choice('react', REACTS, 'none');
    const label = this.getAttribute('label') ?? '';
    if (label !== '' || this.#named) {
      this.pass(this, 'role', label === '' ? null : 'group');
      this.pass(this, 'aria-label', label);
    }
    this.#named = label !== '';
    this.paint(`ir:ir-group ir:flex ir:flex-col ${this.space(['gap']) || 'ir:gap-ir-3'} ${this.space(['padding', 'paddinginline', 'paddingblock'])} ir:rounded-ir-card ir:p-[min(var(--space-5),8%)] ir:text-ir-ink ${EMPHASIS_CLASSES[emphasis]} ${REACT_CLASSES[react]}`);
  }
}

reflect(IrCard);
