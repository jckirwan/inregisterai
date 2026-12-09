import { IrBlock, reflect } from './base.ts';

const RATIOS = ['square', 'wide', 'classic', 'tall'] as const;

/** Square, 16 by 9, 4 by 3, and 3 by 4. */
const RATIO_CLASSES: Readonly<Record<(typeof RATIOS)[number], string>> = {
  square: 'aspect-square',
  wide: 'aspect-video',
  classic: 'aspect-4/3',
  tall: 'aspect-3/4',
};

/**
 * `ir-ratio-box`: keeps a fixed shape, whatever its width. Prop: `ratio`. Slot: `body` (its children).
 *
 * What is put inside fills the box. Anything that does not fit is cut off at the edge.
 */
export class IrRatioBox extends IrBlock {
  static readonly observedAttributes = ['ratio'] as const;

  declare ratio: string;

  protected override update(): void {
    this.paint(`ir-fill-children block min-w-0 overflow-hidden ${RATIO_CLASSES[this.choice('ratio', RATIOS, 'wide')]}`);
  }
}

reflect(IrRatioBox);
