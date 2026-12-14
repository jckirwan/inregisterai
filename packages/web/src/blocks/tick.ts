import { IrBlock } from './base.ts';
import { wireControl } from './field.ts';

/**
 * The shared base for a checkbox, a radio and a switch: one real `<input>` inside its own `<label>`,
 * so pressing the words works too and the whole line is the tap area.
 *
 * With no label nothing is drawn at all, so there is never a tick box nobody can name.
 */
export abstract class IrTick extends IrBlock {
  protected abstract readonly type: 'checkbox' | 'radio';
  protected readonly look: string = 'ir:ir-focus ir:size-ir-tick ir:shrink-0 ir:cursor-pointer ir:accent-ir-action';

  #input: HTMLInputElement | undefined;
  #words: HTMLSpanElement | undefined;
  #applied: string | null = null;
  #label: HTMLElement | undefined;
  /** What the page put inside the block, taken once: more blocks shown after the words. */
  #extras: ChildNode[] | undefined;

  /** What the page put inside the block. A block drawn on a server already holds its own label: what is after its words there is the page's. */
  #given(): ChildNode[] {
    const drawn = [...this.children].find(child => child.localName === 'label' && child.querySelector('input') !== null);
    return drawn === undefined ? [...this.childNodes] : [...drawn.childNodes].slice(2);
  }

  /** What the `change` event carries as `value`. */
  protected abstract read(input: HTMLInputElement): unknown;

  /** Lets a block add to the real input, such as a role. */
  protected dress(_input: HTMLInputElement): void {}

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    this.#extras ??= this.#given();
    const text = this.getAttribute('label') ?? '';
    if (text === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;

    // The input is made once and kept: when the words come back, the same one goes back (0053).
    if (this.#label !== undefined && this.#label.parentElement !== this) this.replaceChildren(this.#label);
    if (this.#input === undefined || this.#words === undefined) {
      const label = document.createElement('label');
      label.className = 'ir:inline-flex ir:min-h-ir-tap ir:cursor-pointer ir:items-center ir:gap-ir-2 ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink';
      const input = document.createElement('input');
      input.type = this.type;
      input.addEventListener('change', event => {
        // The browser's own change event carries no value. Stop it here and raise the declared one.
        event.stopPropagation();
        this.raise('change', { value: this.read(input) });
      });
      const words = document.createElement('span');
      label.append(input, words, ...this.#extras);
      this.replaceChildren(label);
      this.#label = label;
      this.guardChildren(() => [this.#label]);
      this.#input = input;
      this.#words = words;
      this.#applied = null;
    }

    const input = this.#input;
    input.className = this.look;
    input.name = this.getAttribute('name') ?? '';
    const value = this.getAttribute('value');
    if (value !== null) input.value = value;
    input.required = this.flag('required');
    this.dress(input);
    wireControl(input, this.getAttribute('field') ?? '');
    // The setting says how it starts. After that, what the person chose is kept.
    const checked = this.getAttribute('checked');
    if (checked !== this.#applied) {
      this.#applied = checked;
      input.checked = checked === 'true';
    }
    this.#words.textContent = text;
  }
}
