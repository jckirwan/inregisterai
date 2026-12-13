import { reflect } from './base.ts';
import { IrInputField } from './field.ts';

/**
 * `ir-colour-field`: pick a colour. Props: `field`, `name`, `value`. Event: `change` with `{ value }`.
 * It is the browser's own colour control, as it comes.
 */
export class IrColourField extends IrInputField {
  static readonly observedAttributes = ['field', 'name', 'value', 'tap'] as const;

  declare field: string;
  declare name: string;
  declare value: string;

  protected override readonly type = 'color';
  protected override readonly look = 'ir-focus ir-frame-field ir-swatch h-ir-tap w-[calc(var(--tap-min)*1.5)] min-w-ir-tap cursor-pointer rounded-ir-control bg-ir-field-surface p-ir-1';
}

reflect(IrColourField);
