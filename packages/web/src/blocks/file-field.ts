import { reflect } from './base.ts';
import { BUTTON_LOOK } from './button.ts';
import { FIELD_BASE, FIELD_CLASSES, IrInputField, labelId } from './field.ts';
import { drawIcon, stepIcon } from './icons.ts';
import { nextId } from './ids.ts';

/**
 * `ir-file-field`: choose a file to send. Props: `field`, `name`, `accept`, `required`, `drawn`, `emphasis`, `multiple`, `folder`,
 * `capture`, `disabled`. Text slots: `button`, `reason`.
 * Event: `change` with `{ value }`, the name of the file.
 *
 * It is the browser's own file control, as it comes, and the browser supplies the words on it. With `drawn: button` it is drawn
 * as a button with the `button` words, the chosen file's name after it, with the `icon` before the words, or with `iconalone`
 * the icon alone, the words kept as its name. The real input lies over what is drawn, unseen, so a
 * press, Enter and Space open the chooser as the browser does it, with no script, and no second control is made.
 *
 * `drawn: plain` is the browser's field with its button as plain words. `drawn: box` is drawn as a text field, with the
 * `placeholder` words until a file is chosen and then its name. `drawn: area` is a large dashed area with the `button` words,
 * in a step of `size`, and the `hint` under them: the real input covers all of it, so a press anywhere opens the chooser.
 */
const FACES = ['button', 'box', 'area'] as const;
type Face = (typeof FACES)[number];
export class IrFileField extends IrInputField {
  static readonly observedAttributes = ['field', 'name', 'accept', 'required', 'drawn', 'emphasis', 'button', 'tap', 'maxwidth', 'icon', 'iconalone', 'multiple', 'folder', 'capture', 'disabled', 'reason', 'placeholder', 'hint', 'size', 'icontone', 'iconsize'] as const;

  declare multiple: string;
  declare folder: string;
  declare capture: string;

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
  #kind: Face | undefined;
  #hint: HTMLSpanElement | undefined;
  /** The symbol on the button, and the name it was drawn from. */
  #icon: HTMLElement | undefined;
  #drawnIcon = '';

  protected override read(input: HTMLInputElement): unknown {
    const name = [...(input.files ?? [])].map(file => file.name).join(', ');
    // In a box the names stand where the placeholder was, and are part of the control's name from there.
    if (this.#kind === 'box') this.#say(name);
    else if (this.#chosen !== undefined) this.#chosen.textContent = name;
    return name;
  }

  /** Puts the input where this use draws it: in the block, or over the button's face. */
  protected override place(input: HTMLInputElement): void {
    if (this.#box === undefined) this.replaceChildren(input);
    else {
      this.#box.append(input);
      this.replaceChildren(this.#box, ...(this.#kind === 'box' ? [] : [this.#chosen!]));
    }
  }

  /** The words in a box: the chosen names, or the placeholder, which is drawn muted. */
  #say(names: string): void {
    if (this.#words === undefined) return;
    this.#words.textContent = names === '' ? (this.getAttribute('placeholder') ?? '') : names;
    this.#words.className = `ir:min-w-0 ir:truncate ${names === '' ? 'ir:text-ir-muted' : 'ir:text-ir-ink'}`;
  }

  protected override update(): void {
    const drawn = this.getAttribute('drawn');
    const face = FACES.find(one => one === drawn);
    if (face !== this.#kind) {
      this.#kind = face;
      this.#box = undefined;
    }
    if (face !== undefined && this.#box === undefined) {
      const box = document.createElement('span');
      box.dataset['irFileFace'] = face;
      const words = document.createElement('span');
      words.id = nextId('ir-file');
      box.append(words);
      this.#box = box;
      this.#words = words;
      this.#hint = undefined;
      this.#icon = undefined;
      this.#drawnIcon = '';
      this.#chosen = document.createElement('span');
      this.#chosen.className = 'ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted';
    }
    super.update();
    const input = this.control();
    // A yes or no attribute holds no words, so `pass` cannot set it: it takes an empty value as none.
    input.toggleAttribute('multiple', this.flag('multiple') || this.flag('folder'));
    input.toggleAttribute('webkitdirectory', this.flag('folder'));
    // The camera that faces the person, or the one that faces away, where a device has one.
    const camera = this.getAttribute('capture');
    this.pass(input, 'capture', camera === 'front' ? 'user' : camera === 'back' ? 'environment' : null);
    if (face !== undefined ? input.parentElement !== this.#box || this.#box!.parentElement !== this : input.parentElement !== this) this.place(input);
    const field = this.getAttribute('field') ?? '';
    if (face === undefined) {
      input.removeAttribute('aria-labelledby');
      if (drawn === 'plain') {
        // With no button drawn, its words are the field's own: the brand's body size, in the middle of the brand's field height.
        input.classList.replace('ir:text-ir-size-small', 'ir:text-ir-size-body');
        input.classList.add('ir:ir-file-plain');
      }
      return;
    }
    const box = this.#box!;
    const words = this.#words!;
    this.paint(`ir:flex ir:min-w-0 ir:flex-wrap ir:items-center ir:gap-ir-3 ${face === 'button' ? '' : 'ir:w-full'} ${this.space(['maxwidth'])}`);
    const names = [...(input.files ?? [])].map(file => file.name).join(', ');
    if (face === 'box') this.#say(names);
    else words.textContent = this.getAttribute('button') ?? '';
    const name = this.getAttribute('icon') ?? '';
    const tone = this.scaleStep('icontone', '');
    const step = this.scaleStep('iconsize', '');
    const drawnIcon = name === '' ? '' : `${name} ${tone} ${step}`;
    if (drawnIcon !== this.#drawnIcon) {
      this.#icon?.remove();
      this.#icon = name === '' ? undefined : stepIcon(drawIcon(name), step, tone);
      if (this.#icon !== undefined) words.before(this.#icon);
      this.#drawnIcon = drawnIcon;
    }
    // Alone, the symbol is all that shows: the words stay, out of sight, as the control's name.
    const alone = face === 'button' && this.#icon !== undefined && this.flag('iconalone');
    if (face === 'button') words.className = alone ? 'ir:sr-only' : '';
    if (face === 'button') box.className = `${BUTTON_LOOK} ir:relative ir:min-h-ir-button ${alone ? 'ir:min-w-ir-tap ir:px-ir-3' : 'ir:px-ir-button-x'} ir:py-ir-button-y ${this.emphasisClass()}`;
    else if (face === 'box') box.className = `${FIELD_CLASSES} ir:relative ir:flex ir:items-center ir:gap-ir-2`;
    else {
      box.className = 'ir:ir-frame-field ir:relative ir:flex ir:w-full ir:min-w-0 ir:flex-col ir:items-center ir:justify-center ir:gap-ir-2 ir:rounded-ir-control ir:border-dashed ir:px-ir-4 ir:py-ir-6 ir:text-center ir:font-ir-body ir:text-ir-ink';
      const sized = this.looks(['size']);
      words.className = `ir:font-medium ${sized === '' ? 'ir:text-ir-size-body' : sized}`;
      const hint = this.getAttribute('hint') ?? '';
      if (hint === '') this.#hint?.remove();
      else {
        if (this.#hint === undefined) {
          this.#hint = document.createElement('span');
          // The stem of what the field keeps tied to it through a redraw.
          this.#hint.id = nextId('ir-desc');
          this.#hint.className = 'ir:text-ir-size-small ir:text-ir-muted';
        }
        this.#hint.textContent = hint;
        if (this.#hint.parentElement !== box) words.after(this.#hint);
        const said = (input.getAttribute('aria-describedby') ?? '').split(' ').filter(one => one !== '');
        if (!said.includes(this.#hint.id)) input.setAttribute('aria-describedby', [...said, this.#hint.id].join(' '));
      }
    }
    // Over the whole face, its own words and its button unseen: its ring is the browser's focus, drawn round the face.
    input.className = 'ir:ir-focus ir:absolute ir:inset-0 ir:size-full ir:cursor-pointer ir:rounded-ir-control ir:border-0 ir:text-transparent ir:file:hidden';
    // The name starts with a label pointing at it, when there is one, and always holds the words seen (WCAG 2.5.3).
    input.setAttribute('aria-labelledby', `${labelId(field)} ${words.id}`);
  }
}

reflect(IrFileField);
