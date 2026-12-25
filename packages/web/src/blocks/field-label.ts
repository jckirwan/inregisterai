import { IrBlock, reflect } from './base.ts';
import { labelId, markRequired } from './field.ts';

/**
 * `ir-field-label`: names a field. Props: `for`, `size`, `weight`, `face`, `tone`, `align`, `unseen` and `required`. Text slot: `text`.
 *
 * `for` is the `field` setting of the field it names. It draws a real `<label>`, so a screen reader
 * reads it with the field and pressing the words puts the cursor in the field.
 */
export class IrFieldLabel extends IrBlock {
  static readonly observedAttributes = ['text', 'for', 'size', 'weight', 'face', 'tone', 'align', 'unseen', 'required'] as const;

  declare text: string;
  declare for: string;
  declare size: string;
  declare weight: string;
  declare face: string;
  declare tone: string;
  declare align: string;
  declare unseen: string;

  protected override update(): void {
    this.paint(this.flag('unseen') ? 'ir:sr-only' : 'ir:block ir:min-w-0');
    const label = this.inner('label');
    const field = this.getAttribute('for') ?? '';
    label.htmlFor = field;
    // A button named by this label points at it by this id.
    if (field === '') label.removeAttribute('id');
    else label.id = labelId(field);
    // A block, so its line is as tall as its own words and `align` has a width to line them up in.
    label.className = `ir:block ir:font-ir-body ${this.scaleStep('size', '') === '' ? 'ir:text-ir-size-small' : ''} ${this.scaleStep('weight', '') === '' ? 'ir:font-medium' : ''} ${this.scaleStep('tone', '') === '' ? 'ir:text-ir-ink' : ''} ${this.looks()} ${this.behave()}`;
    this.setText(label, this.getAttribute('text') ?? '');
    markRequired(label, this.flag('required'));
  }
}

reflect(IrFieldLabel);
