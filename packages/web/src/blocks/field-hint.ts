import { reflect } from './base.ts';
import { IrNote } from './field.ts';

/** `ir-field-hint`: a line of help under a field. Props: `for`, `size`. Text slot: `text`. It is read out with the field. */
export class IrFieldHint extends IrNote {
  static readonly observedAttributes = ['text', 'for', 'size'] as const;

  declare text: string;
  declare for: string;

  protected override readonly noteKind = 'hint';
  protected override get drawnAs(): string {
    const size = this.looks(['size']);
    return `ir:font-ir-body ${size === '' ? 'ir:text-ir-size-small' : size} ir:text-ir-muted`;
  }
}

reflect(IrFieldHint);
