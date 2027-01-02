import { IrBlock, reflect } from './base.ts';
import { labelId, markRequired } from './field.ts';
import { rootOf } from './root.ts';

/**
 * `ir-field-label`: names a field. Props: `for`, `size`, `weight`, `face`, `tone`, `leading`, `align`, `unseen` and `required`. Text slot: `text`.
 *
 * `for` is the `field` setting of the field it names. It draws a real `<label>`, so a screen reader
 * reads it with the field and pressing the words puts the cursor in the field.
 */
export class IrFieldLabel extends IrBlock {
  static readonly observedAttributes = ['text', 'for', 'size', 'weight', 'face', 'tone', 'leading', 'align', 'unseen', 'required', 'markplace'] as const;

  declare text: string;
  declare for: string;
  declare size: string;
  declare weight: string;
  declare face: string;
  declare tone: string;
  declare leading: string;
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
    label.className = `ir:block ir:font-ir-body ${this.scaleStep('size', '') === '' ? 'ir:text-ir-size-small' : ''} ${this.scaleStep('weight', '') === '' ? 'ir:font-medium' : ''} ${this.scaleStep('tone', '') === '' ? 'ir:text-ir-ink' : ''} ${this.looks(['size', 'weight', 'face', 'tone', 'leading'])} ${this.behave()}`;
    this.setText(label, this.getAttribute('text') ?? '');
    markRequired(label, this.flag('required'), this.getAttribute('markplace') === 'start');
    if (!this.#steady) {
      this.#steady = true;
      // A second press of a double press would take the focus off the field the first gave it, and pick the words.
      label.addEventListener('mousedown', event => {
        if (event.detail > 1) event.preventDefault();
      });
    }
    this.#tell(field);
  }

  #steady = false;

  /** A field that draws an unseen label of its own stands it down while this one names it, so the name is said once. */
  #tell(field: string): void {
    if (field === '') return;
    for (let at = rootOf(this).getElementById(field) as Element | null; at !== null; at = at.parentElement) {
      const named = (at as { named?: () => void }).named;
      if (named !== undefined) return named.call(at);
    }
  }

  // It names its field by the field's id, which it can find only on the page.
  protected override readonly drawsOnConnect = true;

  disconnectedCallback(): void {
    const field = this.getAttribute('for') ?? '';
    // After it has gone, so the field no longer finds it.
    queueMicrotask(() => this.#tell(field));
  }
}

reflect(IrFieldLabel);
