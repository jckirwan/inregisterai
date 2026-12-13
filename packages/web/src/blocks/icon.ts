import { IrBlock, reflect } from './base.ts';
import { CARD_HOVERS, CARD_HOVER_CLASSES } from './card-hover.ts';
import { drawIcon } from './icons.ts';

/**
 * `ir-icon`: a small symbol. Prop: `name`. Text slot: `label`, for an icon that carries meaning.
 *
 * With a label, a screen reader says the label. Without one the icon is decoration and is hidden from screen readers.
 * The symbol is drawn in the colour of the text around it. With `framed`, it sits in a soft square or circle.
 */
export class IrIcon extends IrBlock {
  static readonly observedAttributes = ['label', 'name', 'framed', 'cardhover'] as const;

  declare label: string;
  declare name: string;
  declare framed: string;
  declare cardhover: string;

  protected override update(): void {
    // With cardhover the icon reacts when the card it sits in is hovered or has focus inside it.
    this.paint(`ir:inline-block ${CARD_HOVER_CLASSES[this.choice('cardhover', CARD_HOVERS, 'none')]}`);
    const box = this.inner('span');
    // A framed icon sits in a soft square or circle (the brand's avatar shape), the way a feature or an empty page shows its symbol.
    box.className = this.getAttribute('framed') === 'true' ? 'ir:inline-flex ir:size-12 ir:items-center ir:justify-center ir:rounded-ir-avatar ir:bg-ir-highlight ir:align-middle ir:text-ir-ink' : 'ir:inline-flex ir:align-middle';
    const label = this.getAttribute('label') ?? '';
    this.pass(box, 'role', label === '' ? null : 'img');
    this.pass(box, 'aria-label', label);
    box.replaceChildren(drawIcon(this.getAttribute('name') || 'info'));
  }
}

reflect(IrIcon);
