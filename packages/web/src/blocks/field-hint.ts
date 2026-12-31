import { reflect } from './base.ts';
import { IrNote } from './field.ts';

/** `ir-field-hint`: a line of help under a field. Prop: `for`. Text slot: `text`. It is read out with the field. */
export class IrFieldHint extends IrNote {
  static readonly observedAttributes = ['text', 'for', 'size'] as const;

  declare text: string;
  declare for: string;

  protected override readonly noteKind = 'hint';
  protected override readonly drawnAs = 'ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted';
}

reflect(IrFieldHint);
