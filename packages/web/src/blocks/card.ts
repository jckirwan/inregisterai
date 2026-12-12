import { IrBlock, reflect } from './base.ts';

const EMPHASES = ['normal', 'picked', 'plain', 'dashed'] as const;

const EMPHASIS_CLASSES: Readonly<Record<(typeof EMPHASES)[number], string>> = {
  normal: 'ir-frame-card bg-ir-surface',
  picked: 'ir-frame-pick bg-ir-pick-surface',
  plain: 'ir-frame-tier bg-ir-surface',
  dashed: 'ir-frame-dashed bg-ir-surface',
};

/**
 * `ir-card`: a framed surface that holds other blocks. Props: `emphasis`, `picked`. Slot: `body` (its children).
 *
 * A picked card is the one a person chose. It is drawn with the brand's own pick settings
 * (`--pick-surface` and `--pick-line`), whatever its emphasis.
 *
 * Its padding is the brand's fifth space, or less in a narrow place: a padding percentage is measured against the box
 * the card sits in, so a card squeezed into a small column keeps room for its words instead of pushing them out.
 */
export class IrCard extends IrBlock {
  static readonly observedAttributes = ['emphasis', 'picked', 'gap', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare emphasis: string;
  declare picked: string;
  declare gap: string;

  protected override update(): void {
    const picked = this.getAttribute('picked') === 'true';
    const emphasis = picked ? 'picked' : this.choice('emphasis', EMPHASES, 'normal');
    this.paint(`flex flex-col ${this.space(['gap']) || 'gap-ir-3'} ${this.space(['padding', 'paddinginline', 'paddingblock'])} rounded-ir-card p-[min(var(--spacing-ir-5),8%)] text-ir-ink ${EMPHASIS_CLASSES[emphasis]}`);
  }
}

reflect(IrCard);
