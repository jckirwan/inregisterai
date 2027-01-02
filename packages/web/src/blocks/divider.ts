import { inline } from './inline.ts';
import { IrBlock, reflect } from './base.ts';

const LINES = ['solid', 'dashed', 'gradient', 'dotted'] as const;
const ALIGNS = ['start', 'center', 'end'] as const;

/** Written out whole, so the stylesheet's build finds each. */
const TITLED: Readonly<Record<(typeof ALIGNS)[number], string>> = { start: 'ir:ir-titled-start', center: 'ir:ir-titled-center', end: 'ir:ir-titled-end' };

/** The fill of the line: the brand's line colour, or the brand's rule gradient. */
const LINE_CLASSES: Readonly<Record<(typeof LINES)[number], string>> = {
  solid: 'ir:ir-rule',
  dashed: 'ir:ir-rule-dashed',
  gradient: 'ir:ir-rule-gradient',
  dotted: 'ir:ir-rule-dashed ir:border-dotted!',
};

/**
 * `ir-divider`: a line between two sections. Props: `length`, `line`, `tone`, `direction`, `thickness`, `align`. Text slot: `label`, words in the middle of the line. It draws a real `<hr>`, which screen readers announce as a break.
 *
 * Without `length` it runs the full width of its place, so in a row set to grow it, it fills the rest of the row. With `length`
 * it is as long as that step of the space scale (`ir-length-6` reads `--space-6`), and never longer than its place.
 *
 * With the `label` words, the line is broken by them, at the start, the centre or the end (`align`).
 *
 * With `direction: down` it runs from top to bottom: as tall as the row it is in, or as the room left in its stack, such as the
 * line between the markers of a timeline. It is then a picture of what the blocks beside it say, so a screen reader skips it.
 *
 * With `tone`, a solid or dashed line is drawn in that step of the brand's tones (`ir-tone-accent` reads `--color-accent`) in place of
 * the line colour. A gradient line keeps the brand's rule gradient.
 */
export class IrDivider extends IrBlock {
  static readonly observedAttributes = ['length', 'line', 'tone', 'direction', 'thickness', 'label', 'align', 'decorative'] as const;

  declare length: string;
  declare line: string;
  declare tone: string;
  declare direction: string;
  declare thickness: string;
  declare decorative: string;

  protected override update(): void {
    const rule = this.inner('hr');
    const label = this.getAttribute('label') ?? '';
    const down = this.choice('direction', ['across', 'down'] as const, 'across') === 'down';
    // Left out, a line across is heard and a line down is skipped. A use says otherwise with `decorative`.
    const skipped = this.hasAttribute('decorative') ? this.flag('decorative') : down;
    if (skipped) rule.setAttribute('aria-hidden', 'true');
    else rule.removeAttribute('aria-hidden');
    if (down && !skipped) rule.setAttribute('aria-orientation', 'vertical');
    else rule.removeAttribute('aria-orientation');
    // Words in the line name the break once: the line carries them for a screen reader, and they are drawn for the eye.
    let words = this.querySelector<HTMLElement>(':scope > span');
    if (label === '' || down) words?.remove();
    else {
      words ??= this.appendChild(this.ownerDocument.createElement('span'));
      words.setAttribute('aria-hidden', 'true');
      words.className = 'ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted';
      if (words.textContent !== label) words.textContent = label;
    }
    this.pass(rule, 'aria-label', label === '' || down ? null : label);
    if (down) {
      // With a length it is that tall and stands in the middle, such as a short line beside words. Without one it is as tall
      // as its place. A length is said along the line, so the writing mode turns it to run down.
      const length = this.space(['length']);
      this.paint(length === '' ? `ir:grid ir:self-stretch ir:ir-down` : `ir:grid ir:self-center ir:ir-down ir:[writing-mode:vertical-lr] ${length}`);
      rule.className = `ir:h-full ${this.#look()} ${this.space(['thickness'])}`.trim();
      return;
    }
    const length = this.space(['length']);
    if (label !== '') {
      // The line on each side of the words is drawn by the stylesheet. With a length, the one at the aligned side is that long.
      const stub = this.scaleStep('length', '');
      inline(this, { '--ir-stub': stub === '' ? '' : `var(--space-${stub})` });
      const tone = this.looks(['tone']);
      this.paint(`ir:ir-titled ${TITLED[this.choice('align', ALIGNS, 'center')]} ${this.#dashes()} ${tone === '' ? '' : `ir:[--ir-titled-colour:currentColor] ${tone}`}`);
      rule.className = 'ir:sr-only';
      return;
    }
    this.paint(`ir:block ir:min-w-0 ${length === '' ? '' : 'ir:max-w-full'} ${length}`);
    rule.className = `${this.#look()} ${this.space(['thickness'])}`.trim();
  }

  /** How the lines beside the words are drawn. */
  #dashes(): string {
    const line = this.choice('line', LINES, 'solid');
    return line === 'dashed' ? 'ir:[--ir-titled-style:dashed]' : line === 'dotted' ? 'ir:[--ir-titled-style:dotted]' : '';
  }

  #look(): string {
    const line = this.choice('line', LINES, 'solid');
    const tone = line === 'gradient' ? '' : this.looks(['tone']);
    if (tone === '') return LINE_CLASSES[line];
    return `${line === 'dashed' ? 'ir:ir-rule-tone-dashed' : line === 'dotted' ? 'ir:ir-rule-tone-dashed ir:border-dotted!' : 'ir:ir-rule-tone'} ${tone}`;
  }
}

reflect(IrDivider);
