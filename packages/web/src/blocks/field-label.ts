import { IrBlock, reflect } from './base.ts';

/**
 * `ir-field-label`: names a field. Prop: `for`. Text slot: `text`.
 *
 * `for` is the `field` setting of the field it names. It draws a real `<label>`, so a screen reader
 * reads it with the field and pressing the words puts the cursor in the field.
 */
export class IrFieldLabel extends IrBlock {
  static readonly observedAttributes = ['text', 'for'] as const;

  declare text: string;
  declare for: string;

  protected override update(): void {
    this.paint('block min-w-0');
    const label = this.inner('label');
    label.htmlFor = this.getAttribute('for') ?? '';
    label.className = 'font-ir-body text-ir-size-small font-medium text-ir-ink';
    label.textContent = this.getAttribute('text') ?? '';
  }
}

reflect(IrFieldLabel);
