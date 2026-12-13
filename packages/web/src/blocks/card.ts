import { IrBlock, reflect } from './base.ts';

const EMPHASES = ['normal', 'picked', 'plain', 'dashed'] as const;

const EMPHASIS_CLASSES: Readonly<Record<(typeof EMPHASES)[number], string>> = {
  normal: 'ir:ir-frame-card ir:bg-ir-raised',
  picked: 'ir:ir-frame-pick ir:bg-ir-pick-surface',
  plain: 'ir:ir-frame-tier ir:bg-ir-surface',
  dashed: 'ir:ir-frame-dashed ir:bg-ir-surface',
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
 */
export class IrCard extends IrBlock {
  static readonly observedAttributes = ['emphasis', 'picked', 'react', 'gap', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare emphasis: string;
  declare picked: string;
  declare react: string;
  declare gap: string;

  protected override update(): void {
    const picked = this.getAttribute('picked') === 'true';
    const emphasis = picked ? 'picked' : this.choice('emphasis', EMPHASES, 'normal');
    const react = this.choice('react', REACTS, 'none');
    this.paint(`ir:ir-group ir:flex ir:flex-col ${this.space(['gap']) || 'ir:gap-ir-3'} ${this.space(['padding', 'paddinginline', 'paddingblock'])} ir:rounded-ir-card ir:p-[min(var(--space-5),8%)] ir:text-ir-ink ${EMPHASIS_CLASSES[emphasis]} ${REACT_CLASSES[react]}`);
  }
}

reflect(IrCard);
