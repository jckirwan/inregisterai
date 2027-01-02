import { reflect } from './base.ts';
import { IrNote } from './field.ts';

/** `ir-field-hint`: a line of help under a field. Props: `for`, `size`, `tone`. Text slot: `text`. It is read out with the field. */
export class IrFieldHint extends IrNote {
  static readonly observedAttributes = ['text', 'for', 'size', 'tone'] as const;

  declare text: string;
  declare for: string;

  protected override readonly noteKind = 'hint';
  protected override get drawnAs(): string {
    const size = this.looks(['size']);
    const tone = this.scaleStep('tone', '');
    return `ir:font-ir-body ${size === '' ? 'ir:text-ir-size-small' : size} ${tone === '' ? 'ir:text-ir-muted' : `ir-tone-${tone}`}`;
  }
}

reflect(IrFieldHint);
