import { IrBlock, reflect } from './base.ts';
import { drawRing, dropRing, ringBlock } from './ring.ts';

/**
 * `ir-meter`: a reading within a known range, such as storage used. Props: `value`, `min`, `max`, `low`, `high`, `optimum`.
 * Text slot: `label` (required).
 *
 * It draws the browser's own `<meter>`, or with `look` a ring or an arc beside it, with `words` in the middle (0181). The label is what a screen reader says. With no label nothing is drawn.
 */
export class IrMeter extends IrBlock {
  static readonly observedAttributes = ['label', 'value', 'min', 'max', 'low', 'high', 'optimum', 'fill', 'look', 'width', 'words'] as const;

  declare label: string;
  declare value: string;
  declare min: string;
  declare max: string;
  declare low: string;
  declare high: string;
  declare optimum: string;
  declare fill: string;
  declare look: string;
  declare width: string;
  declare words: string;

  /** The one `<meter>`, kept whichever look the block takes. */
  #control: HTMLMeterElement | undefined;

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    const fill = this.scaleStep('fill', '') === '' ? '' : `ir-bar-${this.scaleStep('fill', '')}`;
    const look = this.choice('look', ['bar', 'ring', 'arc'] as const, 'bar');
    const words = this.getAttribute('words') ?? '';
    let meter: HTMLMeterElement;
    if (look === 'bar') {
      dropRing(this);
      this.style.removeProperty('inline-size');
      this.paint('ir:block ir:min-w-0');
      if (this.#control !== undefined && this.firstElementChild === null) this.append(this.#control);
      meter = this.inner('meter');
      meter.className = `ir:ir-bar ir:block ir:w-full ${fill}`;
    } else {
      this.paint(ringBlock(this, this.scaleStep('width', '')));
      meter = this.#control ?? this.querySelector(':scope > meter') ?? document.createElement('meter');
      meter.className = 'ir:sr-only';
    }
    this.#control = meter;
    meter.setAttribute('aria-label', label);
    this.pass(meter, 'aria-valuetext', words);
    // The range goes on before the reading, so the browser does not clip the reading to the old range.
    for (const name of ['min', 'max', 'low', 'high', 'optimum', 'value']) this.pass(meter, name, this.count(name));
    if (look === 'bar') return;
    const min = this.count('min') ?? 0;
    const max = Math.max(this.count('max') ?? 1, min);
    const value = Math.min(Math.max(this.count('value') ?? 0, min), max);
    const share = max > min ? (value - min) / (max - min) : 0;
    drawRing(this, meter, look, fill, { share, colour: this.#worst(value, min, max) ? 'var(--color-danger)' : 'var(--ir-bar, var(--color-action))', words });
  }

  /** Whether the reading is in the worst of the three parts of the range, as a `<meter>` itself judges it, so a ring warns as a bar does. */
  #worst(value: number, min: number, max: number): boolean {
    const low = this.count('low') ?? min;
    const high = this.count('high') ?? max;
    const best = this.count('optimum') ?? (min + max) / 2;
    if (best < low) return value > high;
    if (best > high) return value < low;
    return false;
  }
}

reflect(IrMeter);
