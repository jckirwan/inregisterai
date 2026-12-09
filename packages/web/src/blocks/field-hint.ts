import { reflect } from './base.ts';
import { IrNote } from './field.ts';

/** `ir-field-hint`: a line of help under a field. Prop: `for`. Text slot: `text`. It is read out with the field. */
export class IrFieldHint extends IrNote {
  static readonly observedAttributes = ['text', 'for'] as const;

  declare text: string;
  declare for: string;

  protected override readonly kind = 'hint';
  protected override readonly look = 'font-ir-body text-ir-size-small text-ir-muted';
}

reflect(IrFieldHint);
