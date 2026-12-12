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
 * With `cap: screen` the box may take at most `--ratio-cap` of the screen height. It keeps its shape, so its width is
 * capped to that height times the ratio. The classes are written out whole so the stylesheet builder can see them.
 */
const CAP_CLASSES: Readonly<Record<(typeof RATIOS)[number], string>> = {
  square: 'mx-auto max-w-[calc(var(--ratio-cap)*1)]',
  wide: 'mx-auto max-w-[calc(var(--ratio-cap)*1.7778)]',
  classic: 'mx-auto max-w-[calc(var(--ratio-cap)*1.3333)]',
  tall: 'mx-auto max-w-[calc(var(--ratio-cap)*0.75)]',
};

/**
 * `ir-ratio-box`: keeps a fixed shape, whatever its width. Props: `ratio`, `cap`. Slot: `body` (its children).
 *
 * What is put inside fills the box. Anything that does not fit is cut off at the edge. `cap: screen` stops it growing taller than the brand's `--ratio-cap`.
 */
export class IrRatioBox extends IrBlock {
  static readonly observedAttributes = ['ratio', 'cap'] as const;

  declare ratio: string;
  declare cap: string;

  protected override update(): void {
    const ratio = this.choice('ratio', RATIOS, 'wide');
    const capped = this.choice('cap', ['none', 'screen'] as const, 'none') === 'screen';
    this.paint(`ir-fill-children block min-w-0 overflow-hidden ${RATIO_CLASSES[ratio]} ${capped ? CAP_CLASSES[ratio] : ''}`);
  }
}

reflect(IrRatioBox);
