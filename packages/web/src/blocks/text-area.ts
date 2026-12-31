import { reflect } from './base.ts';
import { FIELD_BASE, IrField, fieldLook, inBox, reaches, typedFace } from './field.ts';

/**
 * `ir-text-area`: several lines of typed input. Props: `field`, `name`, `value`, `required`. Text slot: `placeholder`. Event: `change` with `{ value }`.
 *
 * It grows with what is typed where the browser can do that itself. Elsewhere it can be dragged taller.
 */
export class IrTextArea extends IrField<HTMLTextAreaElement> {
  static readonly observedAttributes = ['field', 'name', 'value', 'required', 'disabled', 'reason', 'tap', 'maxwidth', 'placeholder', 'look', 'fullwidth', 'size', 'label', 'labelplace', 'face'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare required: string;

  protected override make(): HTMLTextAreaElement {
    return document.createElement('textarea');
  }

  protected override update(): void {
    this.paint(`${this.shape()} ir:min-w-0 ${fieldLook(this)} ${reaches(this.space(['maxwidth']), this.flag('fullwidth'))}`);
    const area = this.control();
    // Its least height is the brand's for a text area, not a one-line field's.
    const size = this.looks(['size']);
    const base = size === '' ? FIELD_BASE : FIELD_BASE.replace('ir:text-ir-size-body', size);
    area.className = `${base.replace(' ir:min-h-ir-field', '')} ir:block ir:min-h-ir-area ir:resize-y ir:py-ir-3 ir:[field-sizing:content] ir:supports-[field-sizing:content]:resize-none`;
    typedFace(area, this.scaleStep('face', ''));
    this.pass(area, 'placeholder', this.getAttribute('placeholder'));
    this.applyValue(area);
    if (this.furnish(area)) {
      area.className = inBox(area.className);
      // What stands at the ends lines up with the first line of words.
      area.parentElement?.classList.add('ir:items-start');
    }
  }
}

reflect(IrTextArea);
