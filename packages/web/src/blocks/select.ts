import { reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { FIELD_CLASSES, IrField } from './field.ts';
import { OPTION_CHANGED, nativeOptions } from './options.ts';

/**
 * `ir-select`: pick one from a list. Props: `field`, `name`, `value`, `required`, `maxwidth`. Slot: `options` (`option` blocks).
 * Text slot: `placeholder`. Event: `change` with `{ value }`.
 *
 * `placeholder` is drawn as a first choice with no value that cannot be picked, so the select shows it until a person picks.
 * `maxwidth`, a step of the brand's maxwidth scale, stops the select short of its row (issue 228).
 *
 * It draws the browser's own `<select>`, with a real `<option>` for each `option` block it was given.
 */
export class IrSelect extends IrField<HTMLSelectElement> {
  static readonly observedAttributes = ['field', 'name', 'value', 'required', 'density', 'disabled', 'reason', 'tap', 'maxwidth', 'placeholder'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare required: string;

  /** The setting that says what is picked, and the way the page drawer shows it again after a save that did not work (0093). */
  readonly turns = 'value';

  putBack(value: unknown): void {
    this.show(value);
    // With nothing picked it shows its first choice, as it does when it is first drawn.
    const select = this.control();
    if (select.selectedIndex < 0 && (value === undefined || value === null || value === '')) select.selectedIndex = 0;
  }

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
    this.paint(`ir:relative ir:block ir:min-w-0 ${this.space(['maxwidth'])}`);
    const select = this.control();
    select.className = `${FIELD_CLASSES} ir:appearance-none ir:cursor-pointer ir:has-[option:checked:disabled]:text-ir-muted ir:pe-[calc(var(--space-3)+var(--icon-size)+var(--space-2))]`;
    // The arrow at the end is drawn here, so every brand shows the same one. A press on it goes through to the select.
    if (this.#chevron === undefined || this.#chevron.parentElement !== this) {
      this.#chevron = drawIcon('down');
      this.#chevron.classList.add('ir:pointer-events-none', 'ir:absolute', 'ir:end-ir-3', 'ir:top-1/2', 'ir:-translate-y-1/2', 'ir:text-ir-ink');
      this.append(this.#chevron);
    }
    // Drawing the choices again must not lose the one a person picked.
    const picked = select.value;
    // A placeholder word is a first choice with no value that cannot be picked, shown until a person picks one (issue 228).
    // With required set, the form is not sent while it is shown.
    const words = this.getAttribute('placeholder') ?? '';
    const lead: HTMLOptionElement[] = [];
    if (words !== '') {
      const first = document.createElement('option');
      first.value = '';
      first.textContent = words;
      first.disabled = true;
      // A site's reset may give a disabled control its own pointer (Tailwind 3 does); this one keeps the select's.
      first.className = 'ir:cursor-[inherit]';
      first.defaultSelected = true;
      lead.push(first);
    }
    select.replaceChildren(...lead, ...nativeOptions(this));
    if (this.#drawn && [...select.options].some(option => option.value === picked)) select.value = picked;
    else {
      // Drawn for the first time, or its choice has gone: the placeholder shows, if it has one, until a value is handed over.
      if (lead.length > 0) select.selectedIndex = 0;
      this.forgetValue();
    }
    this.#drawn = true;
    this.applyValue(select);
  }
}

reflect(IrSelect);
