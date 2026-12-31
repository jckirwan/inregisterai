import { IrBlock, reflect } from './base.ts';
import { drawRing, dropRing, ringBlock } from './ring.ts';

/**
 * `ir-progress`: how far along a task is. Props: `value`, `max`. Text slot: `label` (required).
 *
 * It draws the browser's own `<progress>`, or with `look` a ring or an arc beside it, with `words` in the middle (0181). With no `value` it shows that work is going on without saying how far.
 * The label is what a screen reader says. With no label nothing is drawn.
 */
export class IrProgress extends IrBlock {
  static readonly observedAttributes = ['label', 'value', 'max', 'fill', 'look', 'width', 'words'] as const;

  declare label: string;
  declare value: string;
  declare max: string;
  declare fill: string;
  declare look: string;
  declare width: string;
  declare words: string;

  /** The one `<progress>`, kept whichever look the block takes. */
  #control: HTMLProgressElement | undefined;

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
    const value = this.count('value');
    const max = this.count('max');
    const words = this.getAttribute('words') ?? '';
    let bar: HTMLProgressElement;
    if (look === 'bar') {
      dropRing(this);
      this.style.removeProperty('inline-size');
      this.paint('ir:block ir:min-w-0');
      if (this.#control !== undefined && this.firstElementChild === null) this.append(this.#control);
      bar = this.inner('progress');
      bar.className = `ir:ir-bar ir:block ir:w-full ${fill}`;
    } else {
      this.paint(ringBlock(this, this.scaleStep('width', '')));
      bar = this.#control ?? this.querySelector(':scope > progress') ?? document.createElement('progress');
      bar.className = 'ir:sr-only';
      const share = value === undefined ? undefined : Math.min(Math.max(value / (max !== undefined && max > 0 ? max : 1), 0), 1);
      drawRing(this, bar, look, fill, { share, colour: 'var(--ir-bar, var(--color-action))', words });
    }
    this.#control = bar;
    bar.setAttribute('aria-label', label);
    this.pass(bar, 'aria-valuetext', words);
    this.pass(bar, 'max', max);
    this.pass(bar, 'value', value);
  }
}

reflect(IrProgress);
