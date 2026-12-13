import { IrBlock, reflect } from './base.ts';

/**
 * `ir-meter`: a reading within a known range, such as storage used. Props: `value`, `min`, `max`, `low`, `high`, `optimum`.
 * Text slot: `label` (required).
 *
 * It draws the browser's own `<meter>`. The label is what a screen reader says. With no label nothing is drawn.
 */
export class IrMeter extends IrBlock {
  static readonly observedAttributes = ['label', 'value', 'min', 'max', 'low', 'high', 'optimum', 'fill'] as const;

  declare label: string;
  declare value: string;
  declare min: string;
  declare max: string;
  declare low: string;
  declare high: string;
  declare optimum: string;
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
    const meter = this.inner('meter');
    meter.className = `ir:ir-bar ir:block ir:w-full ${this.scaleStep('fill', '') === '' ? '' : `ir-bar-${this.scaleStep('fill', '')}`}`;
    meter.setAttribute('aria-label', label);
    // The range goes on before the reading, so the browser does not clip the reading to the old range.
    for (const name of ['min', 'max', 'low', 'high', 'optimum', 'value']) this.pass(meter, name, this.count(name));
  }
}

reflect(IrMeter);
