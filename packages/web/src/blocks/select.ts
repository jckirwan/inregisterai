import { reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { FIELD_CLASSES, IrField } from './field.ts';
import { OPTION_CHANGED, nativeOptions } from './options.ts';

/**
 * `ir-select`: pick one from a list. Props: `field`, `name`, `value`, `required`. Slot: `options` (`option` blocks).
 * Event: `change` with `{ value }`.
 *
 * It draws the browser's own `<select>`, with a real `<option>` for each `option` block it was given.
 */
export class IrSelect extends IrField<HTMLSelectElement> {
  static readonly observedAttributes = ['field', 'name', 'value', 'required', 'density', 'disabled', 'reason', 'tap'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare required: string;

  #drawn = false;
  #chevron: HTMLElement | undefined;

  protected override make(): HTMLSelectElement {
    const select = document.createElement('select');
    this.addEventListener(OPTION_CHANGED, event => {
      event.stopPropagation();
      this.update();
    });
    this.#drawn = false;
    return select;
  }

  protected override place(select: HTMLSelectElement): void {
    this.prepend(select);
  }

  protected override update(): void {
    this.paint('ir:relative ir:block ir:min-w-0');
    const select = this.control();
    select.className = `${FIELD_CLASSES} ir:appearance-none ir:cursor-pointer ir:pe-[calc(var(--space-3)+var(--icon-size)+var(--space-2))]`;
    // The arrow at the end is drawn here, so every brand shows the same one. A press on it goes through to the select.
    if (this.#chevron === undefined || this.#chevron.parentElement !== this) {
      this.#chevron = drawIcon('down');
      this.#chevron.classList.add('ir:pointer-events-none', 'ir:absolute', 'ir:end-ir-3', 'ir:top-1/2', 'ir:-translate-y-1/2', 'ir:text-ir-ink');
      this.append(this.#chevron);
    }
    // Drawing the choices again must not lose the one a person picked.
    const picked = select.value;
    select.replaceChildren(...nativeOptions(this));
    if (this.#drawn && [...select.options].some(option => option.value === picked)) select.value = picked;
    else this.forgetValue();
    this.#drawn = true;
    this.applyValue(select);
  }
}

reflect(IrSelect);
