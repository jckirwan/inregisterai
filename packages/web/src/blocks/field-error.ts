import { reflect } from './base.ts';
import { IrNote } from './field.ts';
import { drawIcon } from './icons.ts';

/**
 * `ir-field-error`: says what is wrong with a field. Prop: `for`. Text slot: `text`.
 * It is read out with the field, and the field is marked as not valid. A symbol goes with the words, so colour is not the only sign.
 * With no words there is nothing wrong to say, so no symbol is drawn and it takes no height.
 */
export class IrFieldError extends IrNote {
  static readonly observedAttributes = ['text', 'for'] as const;

  declare text: string;
  declare for: string;

  protected override readonly noteKind = 'error';
  protected override readonly drawnAs = 'ir:flex ir:items-center ir:gap-ir-1 ir:font-ir-body ir:text-ir-size-small ir:text-ir-danger';

  protected override decorate(note: HTMLParagraphElement): void {
    // A live role, so an error that appears after the page has loaded is spoken.
    note.setAttribute('role', 'alert');
    if (note.textContent !== '') note.prepend(drawIcon('warning'));
  }

  protected override decorated(note: HTMLParagraphElement): boolean {
    return note.getAttribute('role') === 'alert' && (note.firstElementChild !== null) === (note.textContent !== '');
  }
}

reflect(IrFieldError);
