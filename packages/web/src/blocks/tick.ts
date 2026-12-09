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
  protected readonly look: string = 'ir-focus size-ir-tick shrink-0 cursor-pointer accent-ir-action';

  #input: HTMLInputElement | undefined;
  #words: HTMLSpanElement | undefined;
  #applied: string | null = null;

  /** What the `change` event carries as `value`. */
  protected abstract read(input: HTMLInputElement): unknown;

  /** Lets a block add to the real input, such as a role. */
  protected dress(_input: HTMLInputElement): void {}

  protected override update(): void {
    this.paint('block min-w-0');
    const text = this.getAttribute('label') ?? '';
    if (text === '') {
      this.replaceChildren();
      this.#input = undefined;
      this.#words = undefined;
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;

    if (this.#input === undefined || this.#words === undefined || !this.contains(this.#input)) {
      const label = document.createElement('label');
      label.className = 'inline-flex min-h-ir-tap cursor-pointer items-center gap-ir-2 font-ir-body text-ir-size-body text-ir-ink';
      const input = document.createElement('input');
      input.type = this.type;
      input.addEventListener('change', event => {
        // The browser's own change event carries no value. Stop it here and raise the declared one.
        event.stopPropagation();
        this.raise('change', { value: this.read(input) });
      });
      const words = document.createElement('span');
      label.append(input, words);
      this.replaceChildren(label);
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
