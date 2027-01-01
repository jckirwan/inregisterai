import { readColour, writeColour } from '../colour.ts';
import { reflect } from './base.ts';
import { IrInputField } from './field.ts';

/**
 * `ir-colour-field`: pick a colour. Props: `field`, `name`, `value`. Event: `change` with `{ value }`.
 * It is the browser's own colour control, as it comes.
 */
export class IrColourField extends IrInputField {
  static readonly observedAttributes = ['field', 'name', 'value', 'tap', 'controlsize', 'disabled', 'reason'] as const;

  declare field: string;
  declare name: string;
  declare value: string;

  protected override readonly type = 'color';
  #read: string | null = null;

  /** The browser's control takes six hex digits only, so a colour written another way, such as in hsl, is turned into them. */
  protected override applyValue(input: HTMLInputElement): void {
    super.applyValue(input);
    const value = this.getAttribute('value');
    if (value === this.#read) return;
    this.#read = value;
    const found = value === null ? undefined : readColour(value);
    if (found !== undefined) this.show(writeColour(found, 'hex'));
  }

  protected override dress(input: HTMLInputElement): void {
    input.classList.add(...this.looks(['controlsize']).split(' ').filter(name => name !== ''));
  }

  protected override readonly drawnAs = 'ir:ir-focus ir:ir-frame-field ir:ir-swatch ir:h-ir-tap ir:w-[calc(var(--tap-min)*1.5)] ir:min-w-ir-tap ir:cursor-pointer ir:rounded-ir-control ir:bg-ir-field-surface ir:p-ir-1';
}

reflect(IrColourField);
