import { reflect } from './base.ts';
import { BUTTON_LOOK } from './button.ts';
import { FIELD_BASE, IrInputField, labelId } from './field.ts';
import { nextId } from './ids.ts';

/**
 * `ir-file-field`: choose a file to send. Props: `field`, `name`, `accept`, `required`, `drawn`, `emphasis`. Text slot: `button`.
 * Event: `change` with `{ value }`, the name of the file.
 *
 * It is the browser's own file control, as it comes, and the browser supplies the words on it. With `drawn: button` it is drawn
 * as a button with the `button` words, the chosen file's name after it. The real input lies over what is drawn, unseen, so a
 * press, Enter and Space open the chooser as the browser does it, with no script, and no second control is made.
 */
export class IrFileField extends IrInputField {
  static readonly observedAttributes = ['field', 'name', 'accept', 'required', 'drawn', 'emphasis', 'button', 'tap', 'maxwidth'] as const;

  declare field: string;
  declare name: string;
  declare accept: string;
  declare required: string;
  declare drawn: string;
  declare emphasis: string;
  declare button: string;

  protected override readonly type = 'file';
  protected override readonly drawnAs = `${FIELD_BASE} ir:ir-file-button ir:cursor-pointer ir:py-ir-1 ir:ps-ir-1 ir:text-ir-size-small`;
  protected override readonly passed = ['accept'] as const;

  #box: HTMLSpanElement | undefined;
  #words: HTMLSpanElement | undefined;
  #chosen: HTMLSpanElement | undefined;

  protected override read(input: HTMLInputElement): unknown {
    const name = input.files?.[0]?.name ?? '';
    if (this.#chosen !== undefined) this.#chosen.textContent = name;
    return name;
  }

  /** Puts the input where this use draws it: in the block, or over the button's face. */
  protected override place(input: HTMLInputElement): void {
    if (this.#box === undefined) this.replaceChildren(input);
    else {
      this.#box.append(input);
      this.replaceChildren(this.#box, this.#chosen!);
    }
  }

  protected override update(): void {
    const button = this.getAttribute('drawn') === 'button';
    if (button && this.#box === undefined) {
      const face = document.createElement('span');
      face.dataset['irFileFace'] = '';
      const words = document.createElement('span');
      words.id = nextId('ir-file');
      face.append(words);
      this.#box = face;
      this.#words = words;
      this.#chosen = document.createElement('span');
      this.#chosen.className = 'ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted';
    } else if (!button) this.#box = undefined;
    super.update();
    const input = this.control();
    if (button ? input.parentElement !== this.#box : input.parentElement !== this) this.place(input);
    const field = this.getAttribute('field') ?? '';
    if (!button) {
      input.removeAttribute('aria-labelledby');
      return;
    }
    this.paint(`ir:flex ir:min-w-0 ir:flex-wrap ir:items-center ir:gap-ir-3 ${this.space(['maxwidth'])}`);
    this.#words!.textContent = this.getAttribute('button') ?? '';
    this.#box!.className = `${BUTTON_LOOK} ir:relative ir:min-h-ir-button ir:px-ir-button-x ir:py-ir-button-y ${this.emphasisClass()}`;
    // Over the whole face, its own words and its button unseen: its ring is the browser's focus, drawn round the button.
    input.className = 'ir:ir-focus ir:absolute ir:inset-0 ir:size-full ir:cursor-pointer ir:rounded-ir-control ir:border-0 ir:text-transparent ir:file:hidden';
    // The name starts with a label pointing at it, when there is one, and always holds the words seen (WCAG 2.5.3).
    input.setAttribute('aria-labelledby', `${labelId(field)} ${this.#words!.id}`);
  }
}

reflect(IrFileField);
