import { reflect } from './base.ts';
import { FIELD_BASE, IrField, fieldLook } from './field.ts';

/**
 * `ir-text-area`: several lines of typed input. Props: `field`, `name`, `value`, `required`. Text slot: `placeholder`. Event: `change` with `{ value }`.
 *
 * It grows with what is typed where the browser can do that itself. Elsewhere it can be dragged taller.
 */
export class IrTextArea extends IrField<HTMLTextAreaElement> {
  static readonly observedAttributes = ['field', 'name', 'value', 'required', 'disabled', 'reason', 'tap', 'maxwidth', 'placeholder', 'look'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare required: string;

  protected override make(): HTMLTextAreaElement {
    return document.createElement('textarea');
  }

  protected override update(): void {
    this.paint(`ir:block ir:min-w-0 ${this.space(['maxwidth'])}`);
    fieldLook(this);
    const area = this.control();
    // Its least height is the brand's for a text area, not a one-line field's.
    area.className = `${FIELD_BASE.replace(' ir:min-h-ir-field', '')} ir:block ir:min-h-ir-area ir:resize-y ir:py-ir-3 ir:[field-sizing:content] ir:supports-[field-sizing:content]:resize-none`;
    this.pass(area, 'placeholder', this.getAttribute('placeholder'));
    this.applyValue(area);
  }
}

reflect(IrTextArea);
