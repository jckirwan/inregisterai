import { ownValue } from '../own.ts';
import { IrBlock, reflect } from './base.ts';

/** The old names of a size, until the check refuses them (0024). They mean steps 2, 4 and 5 of the space scale. */
const OLD_SIZES: Readonly<Record<string, string>> = { small: '2', regular: '4', large: '5' };

/**
 * `ir-spacer`: pushes blocks apart. Prop: `size`.
 *
 * With `fill` it takes all the room left over in a row or a stack. Any other size is a step of the space scale, and the brand says how big.
 * It holds nothing, so it is hidden from screen readers.
 */
export class IrSpacer extends IrBlock {
  static readonly observedAttributes = ['size'] as const;

  declare size: string;

  protected override update(): void {
    // A step per screen, such as "8 lg:0": the same room classes, one for each screen size named.
    const sized = this.perScreen('size').replaceAll('ir-size-', 'ir-box-');
    if (sized !== '') {
      this.paint(`ir:block ir:shrink-0 ${sized}`);
      this.setAttribute('aria-hidden', 'true');
      return;
    }
    const named = this.scaleStep('size', 'fill');
    const size = ownValue(OLD_SIZES, named) ?? named;
    this.paint(`ir:block ir:shrink-0 ${size === 'fill' ? 'ir:grow' : `ir-box-${size}`}`);
    this.setAttribute('aria-hidden', 'true');
  }
}

reflect(IrSpacer);
