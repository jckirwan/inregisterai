import { IrBlock, reflect } from './base.ts';

/**
 * `ir-progress`: how far along a task is. Props: `value`, `max`. Text slot: `label` (required).
 *
 * It draws the browser's own `<progress>`. With no `value` it shows that work is going on without saying how far.
 * The label is what a screen reader says. With no label nothing is drawn.
 */
export class IrProgress extends IrBlock {
  static readonly observedAttributes = ['label', 'value', 'max', 'fill'] as const;

  declare label: string;
  declare value: string;
  declare max: string;
  declare fill: string;

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    this.paint('ir:block ir:min-w-0');
    const bar = this.inner('progress');
    bar.className = `ir:ir-bar ir:block ir:w-full ${this.scaleStep('fill', '') === '' ? '' : `ir-bar-${this.scaleStep('fill', '')}`}`;
    bar.setAttribute('aria-label', label);
    this.pass(bar, 'max', this.count('max'));
    this.pass(bar, 'value', this.count('value'));
  }
}

reflect(IrProgress);
