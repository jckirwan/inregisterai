import { IrBlock, reflect } from './base.ts';

const LINES = ['solid', 'dashed', 'gradient'] as const;

/** The fill of the line: the brand's line colour, or the brand's rule gradient. */
const LINE_CLASSES: Readonly<Record<(typeof LINES)[number], string>> = {
  solid: 'ir:ir-rule',
  dashed: 'ir:ir-rule-dashed',
  gradient: 'ir:ir-rule-gradient',
};

/**
 * `ir-divider`: a line between two sections. Props: `length`, `line`, `tone`. It draws a real `<hr>`, which screen readers announce as a break.
 *
 * Without `length` it runs the full width of its place, so in a row set to grow it, it fills the rest of the row. With `length`
 * it is as long as that step of the space scale (`ir-length-6` reads `--space-6`), and never longer than its place.
 *
 * With `tone`, a solid or dashed line is drawn in that step of the brand's tones (`ir-tone-accent` reads `--color-accent`) in place of
 * the line colour. A gradient line keeps the brand's rule gradient.
 */
export class IrDivider extends IrBlock {
  static readonly observedAttributes = ['length', 'line', 'tone'] as const;

  declare length: string;
  declare line: string;
  declare tone: string;

  protected override update(): void {
    const length = this.space(['length']);
    this.paint(`ir:block ir:min-w-0 ${length === '' ? '' : 'ir:max-w-full'} ${length}`);
    const line = this.choice('line', LINES, 'solid');
    const tone = line === 'gradient' ? '' : this.looks(['tone']);
    this.inner('hr').className = tone === '' ? LINE_CLASSES[line] : `${line === 'dashed' ? 'ir:ir-rule-tone-dashed' : 'ir:ir-rule-tone'} ${tone}`;
  }
}

reflect(IrDivider);
