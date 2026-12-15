import { reflect } from './base.ts';
import { FIELD_BASE, IrInputField } from './field.ts';

/**
 * `ir-file-field`: choose a file to send. Props: `field`, `name`, `accept`, `required`. Event: `change` with `{ value }`, the name of the file.
 * It is the browser's own file control, as it comes. The browser supplies the words on it.
 */
export class IrFileField extends IrInputField {
  static readonly observedAttributes = ['field', 'name', 'accept', 'required', 'tap', 'maxwidth'] as const;

  declare field: string;
  declare name: string;
  declare accept: string;
  declare required: string;

  protected override readonly type = 'file';
  protected override readonly look = `${FIELD_BASE} ir:ir-file-button ir:cursor-pointer ir:py-ir-1 ir:ps-ir-1 ir:text-ir-size-small`;
  protected override readonly passed = ['accept'] as const;

  protected override read(input: HTMLInputElement): unknown {
    return input.files?.[0]?.name ?? '';
  }
}

reflect(IrFileField);
