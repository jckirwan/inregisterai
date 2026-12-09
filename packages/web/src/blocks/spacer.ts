import { IrBlock, reflect } from './base.ts';

const SIZES = ['fill', 'small', 'regular', 'large'] as const;

const SIZE_CLASSES: Readonly<Record<(typeof SIZES)[number], string>> = {
  fill: 'grow',
  small: 'min-h-ir-2 min-w-ir-2',
  regular: 'min-h-ir-4 min-w-ir-4',
  large: 'min-h-ir-5 min-w-ir-5',
};

/**
 * `ir-spacer`: pushes blocks apart. Prop: `size`.
 *
 * With `fill` it takes all the room left over in a row or a stack. The other sizes are the brand's own spacing steps.
 * It holds nothing, so it is hidden from screen readers.
 */
export class IrSpacer extends IrBlock {
  static readonly observedAttributes = ['size'] as const;

  declare size: string;

  protected override update(): void {
    this.paint(`block shrink-0 ${SIZE_CLASSES[this.choice('size', SIZES, 'fill')]}`);
    this.setAttribute('aria-hidden', 'true');
  }
}

reflect(IrSpacer);
