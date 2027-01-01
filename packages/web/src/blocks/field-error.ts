import { reflect } from './base.ts';
import { IrNote } from './field.ts';
import { drawIcon } from './icons.ts';
import { rootOf } from './root.ts';

/**
 * `ir-field-error`: says what is wrong with a field. Prop: `for`. Text slot: `text`.
 * It is read out with the field, and the field is marked as not valid. A symbol goes with the words, so colour is not the only sign.
 * With no words there is nothing wrong to say, so no symbol is drawn and it takes no height.
 *
 * When the contract layer refuses its field (0125), it shows the constraint's words in place of its own until the person
 * changes something. Where focus moves to the field as they appear, they are not announced too: the field reads them.
 */
export class IrFieldError extends IrNote {
  static readonly observedAttributes = ['text', 'for', 'size', 'iconunseen', 'atsend'] as const;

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
    // With `atsend`, nothing is said until the form has been sent and the browser found the field wrong.
    if (this.#refusal === undefined && this.flag('atsend')) return '';
    return this.#refusal?.words ?? super.words();
  }

  /** The tree listened to while `atsend` is on, so a field-error without it costs nothing. */
  #heard: Node | undefined;

  /** The browser's own refusal of the field, said here in place of its bubble (`atsend`). */
  readonly #invalid = (event: Event): void => {
    const control = event.target as HTMLInputElement;
    const field = this.getAttribute('for') ?? '';
    // A list drawn by the page is held by an input that stands for it (0214).
    if (field === '' || (control.dataset['irStandsFor'] ?? control.id) !== field) return;
    event.preventDefault();
    // Held back, the browser goes to no field, so the first one wrong takes the focus here.
    const first = [...(control.form?.elements ?? [])].find(one => (one as HTMLInputElement).willValidate && !(one as HTMLInputElement).validity.valid);
    const leads = first === control || first === undefined;
    this.refuse(this.getAttribute('text') || control.validationMessage, leads);
    if (leads) control.focus();
  };

  /** A field being put right takes its words down, or says what is wrong now. */
  readonly #typed = (event: Event): void => {
    const control = event.target as HTMLInputElement;
    if (this.#refusal === undefined || (control.dataset['irStandsFor'] ?? control.id) !== this.getAttribute('for')) return;
    if (control.validity.valid) this.refuse();
    else this.refuse(this.getAttribute('text') || control.validationMessage, true);
  };

  readonly #cleared = (event: Event): void => {
    if ((event.target as Element).contains(this)) this.refuse();
  };

  #listen(on: boolean): void {
    const root = on ? rootOf(this) : undefined;
    if (root === this.#heard) return;
    for (const [name, heard] of [['invalid', this.#invalid], ['input', this.#typed], ['change', this.#typed], ['ir-filled', this.#typed], ['reset', this.#cleared]] as const) {
      this.#heard?.removeEventListener(name, heard, true);
      root?.addEventListener(name, heard, true);
    }
    this.#heard = root;
  }

  protected override update(): void {
    this.#listen(this.isConnected && this.flag('atsend'));
    super.update();
  }

  override disconnectedCallback(): void {
    this.#listen(false);
    super.disconnectedCallback();
  }

  /** Not announced while the field it belongs to is given the focus, which reads it. */
  #quiet(): boolean {
    return this.#refusal?.quiet === true;
  }

  protected override decorate(note: HTMLParagraphElement): void {
    // A live role, so an error that appears after the page has loaded is spoken.
    if (this.#quiet()) note.removeAttribute('role');
    else note.setAttribute('role', 'alert');
    if (note.textContent !== '' && !this.flag('iconunseen')) note.prepend(drawIcon('warning'));
  }

  protected override decorated(note: HTMLParagraphElement): boolean {
    const symbol = note.firstElementChild;
    return note.getAttribute('role') === (this.#quiet() ? null : 'alert') && (note.textContent === '' || this.flag('iconunseen') ? symbol === null : symbol?.isEqualNode(drawIcon('warning')) === true);
  }
}

reflect(IrFieldError);
