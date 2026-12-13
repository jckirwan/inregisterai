import { IrBlock, reflect } from './base.ts';

/**
 * `ir-brand-section`: puts everything inside it in a named brand. Prop: `brand`. Slot: `body` (its children).
 *
 * It only sets `data-brand` on itself. The stylesheet does the rest: every setting inside takes that brand's value.
 */
export class IrBrandSection extends IrBlock {
  static readonly observedAttributes = ['brand', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare brand: string;

  protected override update(): void {
    this.paint(`ir:block ir:min-w-0 ${this.space(['padding', 'paddinginline', 'paddingblock'])}`);
    const brand = this.getAttribute('brand');
    if (brand === null || brand === '') delete this.dataset.brand;
    else this.dataset.brand = brand;
  }
}

reflect(IrBrandSection);
