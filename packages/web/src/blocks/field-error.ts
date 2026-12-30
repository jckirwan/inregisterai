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
  static readonly observedAttributes = ['text', 'for'] as const;

  declare text: string;
  declare for: string;

  protected override readonly noteKind = 'error';
  protected override readonly drawnAs = 'ir:flex ir:items-center ir:gap-ir-1 ir:font-ir-body ir:text-ir-size-small ir:text-ir-danger';

  /** What a constraint says of the field for now, and whether the field's focus is what reads it. Not a setting. */
  #refusal: { readonly words: string; readonly quiet: boolean } | undefined;

  /** Called by the contract layer while the field is refused, and with nothing once it no longer is (0125). */
  refuse(words?: string, quiet = false): void {
    this.#refusal = words === undefined ? undefined : { words, quiet };
    this.redraw();
  }

  protected override words(): string {
    return this.#refusal?.words ?? super.words();
  }

  /** Not announced while the field it belongs to is given the focus, which reads it. */
  #quiet(): boolean {
    return this.#refusal?.quiet === true;
  }

  protected override decorate(note: HTMLParagraphElement): void {
    // A live role, so an error that appears after the page has loaded is spoken.
    if (this.#quiet()) note.removeAttribute('role');
    else note.setAttribute('role', 'alert');
    if (note.textContent !== '') note.prepend(drawIcon('warning'));
  }

  protected override decorated(note: HTMLParagraphElement): boolean {
    const symbol = note.firstElementChild;
    return note.getAttribute('role') === (this.#quiet() ? null : 'alert') && (note.textContent === '' ? symbol === null : symbol?.isEqualNode(drawIcon('warning')) === true);
  }
}

reflect(IrFieldError);
