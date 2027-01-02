import { reflect } from './base.ts';
import { FIELD_CLASSES, IrInputField } from './field.ts';

/**
 * `ir-date-field`: a field for a date. Props: `field`, `name`, `value`, `min`, `max`, `required`, `tap`, `maxwidth`, `paddingblock`, `size`. Event: `change` with `{ value }`.
 * It is the browser's own date control, as it comes. The browser writes the month names in the person's language.
 */
export class IrDateField extends IrInputField {
  static readonly observedAttributes = ['fieldpadding', 'field', 'name', 'value', 'min', 'max', 'required', 'disabled', 'reason', 'tap', 'maxwidth', 'look', 'paddingblock', 'size', 'fullwidth', 'label', 'labelplace', 'description', 'endlook', 'labeltone'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare min: string;
  declare max: string;
  declare required: string;

  protected override readonly type = 'date';
  protected override readonly drawnAs = `${FIELD_CLASSES} ir:ir-picker-icon`;
  protected override readonly passed = ['min', 'max'] as const;
}

reflect(IrDateField);
