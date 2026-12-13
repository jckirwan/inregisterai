import { IrBlock, reflect } from './base.ts';

const LINES = ['solid', 'gradient'] as const;

/** The fill of the line: the brand's line colour, or the brand's rule gradient. */
const LINE_CLASSES: Readonly<Record<(typeof LINES)[number], string>> = {
  solid: 'ir:ir-rule',
  gradient: 'ir:ir-rule-gradient',
};

/**
 * `ir-divider`: a line between two sections. Props: `length`, `line`. It draws a real `<hr>`, which screen readers announce as a break.
 *
 * Without `length` it runs the full width of its place, so in a row set to grow it, it fills the rest of the row. With `length`
 * it is as long as that step of the space scale (`ir-length-6` reads `--space-6`), and never longer than its place.
 */
export class IrDivider extends IrBlock {
  static readonly observedAttributes = ['length', 'line'] as const;

  declare length: string;
  declare line: string;

  protected override update(): void {
    const length = this.space(['length']);
    this.paint(`ir:block ir:min-w-0 ${length === '' ? '' : 'ir:max-w-full'} ${length}`);
    this.inner('hr').className = LINE_CLASSES[this.choice('line', LINES, 'solid')];
  }
}

reflect(IrDivider);
