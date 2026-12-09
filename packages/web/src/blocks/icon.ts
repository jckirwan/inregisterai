import { IrBlock, reflect } from './base.ts';
import { ICON_NAMES, drawIcon } from './icons.ts';

/**
 * `ir-icon`: a small symbol. Prop: `name`. Text slot: `label`, for an icon that carries meaning.
 *
 * With a label, a screen reader says the label. Without one the icon is decoration and is hidden from screen readers.
 * The symbol is drawn in the colour of the text around it. With `framed`, it sits in a soft square or circle.
 */
export class IrIcon extends IrBlock {
  static readonly observedAttributes = ['label', 'name', 'framed'] as const;

  declare label: string;
  declare name: string;
  declare framed: string;

  protected override update(): void {
    this.paint('inline-block');
    const box = this.inner('span');
    // A framed icon sits in a soft square or circle (the brand's avatar shape), the way a feature or an empty page shows its symbol.
    box.className = this.getAttribute('framed') === 'true' ? 'inline-flex size-12 items-center justify-center rounded-ir-avatar bg-ir-highlight align-middle text-ir-ink' : 'inline-flex align-middle';
    const label = this.getAttribute('label') ?? '';
    this.pass(box, 'role', label === '' ? null : 'img');
    this.pass(box, 'aria-label', label);
    box.replaceChildren(drawIcon(this.choice('name', ICON_NAMES, 'info')));
  }
}

reflect(IrIcon);
