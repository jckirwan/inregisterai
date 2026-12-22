import { reflect } from './base.ts';
import { FIELD_CLASSES, IrInputField, typedFace } from './field.ts';

/**
 * `ir-number-field`: a field for a number. Props: `field`, `name`, `value`, `min`, `max`, `step`, `required`, `face`.
 * Event: `change` with `{ value }` as a number. An empty field gives no number, so nothing is raised for it.
 */
export class IrNumberField extends IrInputField {
  static readonly observedAttributes = ['field', 'name', 'value', 'min', 'max', 'step', 'required', 'disabled', 'reason', 'tap', 'maxwidth', 'face'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare min: string;
  declare max: string;
  declare step: string;
  declare required: string;

  protected override readonly type = 'number';
  protected override readonly look = `${FIELD_CLASSES} ir:ir-field-plain`;
  protected override readonly passed = ['min', 'max', 'step'] as const;

  protected override update(): void {
    super.update();
    typedFace(this.control(), this.scaleStep('face', ''));
  }

  protected override read(input: HTMLInputElement): unknown {
    return input.valueAsNumber;
  }
}

reflect(IrNumberField);
