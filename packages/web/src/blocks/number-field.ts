import { reflect } from './base.ts';
import { FIELD_CLASSES, IrInputField, typedFace } from './field.ts';

/**
 * `ir-number-field`: a field for a number. Props: `field`, `name`, `value`, `min`, `max`, `step`, `required`, `face`, `paddingblock`. Text slot: `placeholder`.
 * Event: `change` with `{ value }` as a number. An empty field gives no number, so nothing is raised for it.
 */
export class IrNumberField extends IrInputField {
  static readonly observedAttributes = ['fieldpadding', 'field', 'name', 'value', 'min', 'max', 'step', 'required', 'disabled', 'reason', 'tap', 'maxwidth', 'face', 'placeholder', 'paddingblock', 'look', 'fullwidth', 'label', 'labelplace', 'size', 'description', 'endlook', 'labeltone'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare min: string;
  declare max: string;
  declare step: string;
  declare required: string;

  protected override readonly type = 'number';
  protected override readonly drawnAs = `${FIELD_CLASSES} ir:ir-field-plain`;
  protected override readonly passed = ['min', 'max', 'step', 'placeholder'] as const;

  protected override dress(input: HTMLInputElement): void {
    typedFace(input, this.scaleStep('face', ''));
  }

  protected override read(input: HTMLInputElement): unknown {
    return input.valueAsNumber;
  }
}

reflect(IrNumberField);
