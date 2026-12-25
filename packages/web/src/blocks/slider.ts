import { reflect } from './base.ts';
import { IrInputField } from './field.ts';

/**
 * `ir-slider`: a value picked along a line. Props: `field`, `name`, `value`, `min`, `max`, `step`.
 * Event: `change` with `{ value }` as a number. It is a real range input, so the arrow keys move it.
 */
export class IrSlider extends IrInputField {
  static readonly observedAttributes = ['field', 'name', 'value', 'min', 'max', 'step', 'disabled', 'reason', 'tap', 'maxwidth'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare min: string;
  declare max: string;
  declare step: string;

  protected override readonly type = 'range';
  protected override readonly drawnAs = 'ir:ir-slider ir:min-h-ir-tap ir:w-full ir:min-w-0';
  protected override readonly passed = ['min', 'max', 'step'] as const;

  #bound: HTMLInputElement | undefined;

  /** The setting that says where it stands, and the way the page drawer shows it again after a save that did not work (0093). */
  readonly turns = 'value';

  putBack(value: unknown): void {
    this.show(value);
    if (this.#bound !== undefined) this.#fill(this.#bound);
  }

  /** Tells the style how far along the track the thumb is, so the part up to it can be drawn in the action colour. */
  #fill(input: HTMLInputElement): void {
    const min = input.min === '' ? 0 : Number(input.min);
    const max = input.max === '' ? 100 : Number(input.max);
    const share = max > min ? ((input.valueAsNumber - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--ir-fill', `${Number.isFinite(share) ? share : 0}%`);
  }

  protected override update(): void {
    super.update();
    const input = this.querySelector('input');
    if (input === null) return;
    if (this.#bound !== input) {
      this.#bound = input;
      input.addEventListener('input', () => this.#fill(input));
    }
    this.#fill(input);
  }

  protected override read(input: HTMLInputElement): unknown {
    return input.valueAsNumber;
  }
}

reflect(IrSlider);
