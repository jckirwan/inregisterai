import { IrBlock, reflect } from './base.ts';

/**
 * With `cap: screen` the box may take at most `--ratio-cap` of the screen height. It keeps its shape, so its width is
 * capped to that height times the ratio, which the ratio step leaves in `--ir-ratio`.
 */
const CAP = 'ir:mx-auto ir:max-w-[calc(var(--ratio-cap)*var(--ir-ratio,1.7778))]';

/**
 * `ir-ratio-box`: keeps a fixed shape, whatever its width. Props: `ratio`, `cap`, `round`. Slot: `body` (its children).
 *
 * What is put inside fills the box. Anything that does not fit is cut off at the edge. `cap: screen` stops it growing taller than the brand's `--ratio-cap`.
 */
export class IrRatioBox extends IrBlock {
  static readonly observedAttributes = ['ratio', 'cap', 'round'] as const;

  declare ratio: string;
  declare cap: string;
  declare round: string;

  protected override update(): void {
    const capped = this.choice('cap', ['none', 'screen'] as const, 'none') === 'screen';
    this.paint(`ir:ir-fill-children ir:block ir:min-w-0 ir:overflow-hidden ${this.scaleStep('ratio', '') === '' ? 'ir-ratio-wide' : this.looks(['ratio'])} ${this.looks(['round'])} ${capped ? CAP : ''}`);
  }
}

reflect(IrRatioBox);
