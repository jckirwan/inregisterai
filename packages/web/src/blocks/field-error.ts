import { reflect } from './base.ts';
import { IrNote } from './field.ts';
import { drawIcon } from './icons.ts';

/**
 * `ir-field-error`: says what is wrong with a field. Prop: `for`. Text slot: `text`.
 * It is read out with the field, and the field is marked as not valid. A symbol goes with the words, so colour is not the only sign.
 * With no words there is nothing wrong to say, so no symbol is drawn and it takes no height.
 *
 * When the contract layer refuses its field (0125), it shows the constraint's words in place of its own until the person
 * changes something. Where focus moves to the field as they appear, they are not announced too: the field reads them.
 */
export class IrFieldError extends IrNote {
  // `data-refused` and `data-quiet` are the contract layer's, not settings a page writes.
  static readonly observedAttributes = ['text', 'for', 'data-refused', 'data-quiet'] as const;

  declare text: string;
  declare for: string;

  protected override readonly noteKind = 'error';
  protected override readonly drawnAs = 'ir:flex ir:items-center ir:gap-ir-1 ir:font-ir-body ir:text-ir-size-small ir:text-ir-danger';

  protected override words(): string {
    return this.getAttribute('data-refused') ?? super.words();
  }

  /** Not announced while the field it belongs to is given the focus, which reads it. */
  #quiet(): boolean {
    return this.hasAttribute('data-refused') && this.hasAttribute('data-quiet');
  }

  protected override decorate(note: HTMLParagraphElement): void {
    // A live role, so an error that appears after the page has loaded is spoken.
    if (this.#quiet()) note.removeAttribute('role');
    else note.setAttribute('role', 'alert');
    if (note.textContent !== '') note.prepend(drawIcon('warning'));
  }

  protected override decorated(note: HTMLParagraphElement): boolean {
    return note.getAttribute('role') === (this.#quiet() ? null : 'alert') && (note.firstElementChild !== null) === (note.textContent !== '');
  }
}

reflect(IrFieldError);
