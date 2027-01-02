import { reflect } from './base.ts';
import { FIELD_CLASSES, IrInputField } from './field.ts';

/**
 * `ir-time-field`: a field for a time. Props: `field`, `name`, `value`, `min`, `max`, `required`, `tap`, `maxwidth`, `paddingblock`, `size`. Event: `change` with `{ value }`.
 * It is the browser's own time control, as it comes.
 */
export class IrTimeField extends IrInputField {
  static readonly observedAttributes = ['fieldpadding', 'field', 'name', 'value', 'min', 'max', 'required', 'disabled', 'reason', 'tap', 'maxwidth', 'look', 'paddingblock', 'size', 'fullwidth', 'label', 'labelplace', 'description', 'endlook'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare min: string;
  declare max: string;
  declare required: string;

  protected override readonly type = 'time';
  protected override readonly drawnAs = `${FIELD_CLASSES} ir:ir-picker-icon`;
  protected override readonly passed = ['min', 'max'] as const;
}

reflect(IrTimeField);
