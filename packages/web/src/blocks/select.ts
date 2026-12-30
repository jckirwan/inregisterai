import { reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { FIELD_CLASSES, IrField, fieldLook, floatingLabel, markRequired, reaches } from './field.ts';
import { OPTION_CHANGED, nativeOptions } from './options.ts';
import { focusedIn } from './root.ts';

/**
 * `ir-select`: pick one from a list. Props: `field`, `name`, `value`, `required`, `maxwidth`. Slot: `options` (`option` blocks).
 * Text slots: `label`, `placeholder`. Event: `change` with `{ value }`.
 *
 * With `value: ""` and no placeholder nothing is chosen and no words show; its `field-label` still names it.
 * `placeholder` is drawn as a first choice with no value that cannot be picked, so the select shows it until a person picks.
 * `maxwidth`, a step of the brand's maxwidth scale, stops the select short of its row (issue 228).
 * With `labelplace: inside` and a `label`, it draws its own label in its box, as a text field does: resting while the
 * placeholder is picked, and lifted onto the border once there is a choice.
 * With `labelplace: raised` it stays lifted, whatever is picked.
 *
 * It draws the browser's own `<select>`, with a real `<option>` for each `option` block it was given.
 */
export class IrSelect extends IrField<HTMLSelectElement> {
  static readonly observedAttributes = ['field', 'name', 'value', 'required', 'density', 'disabled', 'reason', 'tap', 'maxwidth', 'placeholder', 'label', 'labelplace', 'look', 'fullwidth', 'size', 'arrowicon'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare required: string;
  declare arrowicon: string;

  /** The setting that says what is picked, and the way the page drawer shows it again after a save that did not work (0093). */
  readonly turns = 'value';

  putBack(value: unknown): void {
    this.show(value);
    // With nothing picked it shows its first choice, as it does when it is first drawn.
    const select = this.control();
    if (select.selectedIndex < 0 && (value === undefined || value === null || value === '')) select.selectedIndex = 0;
    this.#lift(select);
  }

  #drawn = false;
  #chevron: HTMLElement | undefined;
  #label: HTMLLabelElement | undefined;

  protected override make(): HTMLSelectElement {
    const select = document.createElement('select');
    this.addEventListener(OPTION_CHANGED, event => {
      event.stopPropagation();
      this.redraw();
    });
    for (const name of ['change', 'focus', 'blur']) select.addEventListener(name, () => this.#lift(select));
    this.#drawn = false;
    return select;
  }

  protected override place(select: HTMLSelectElement): void {
    // A select drawn on a server already holds one, with its arrow. This one takes their place (issue 421).
    for (const drawn of this.querySelectorAll(':scope > select, :scope > label, :scope > [data-ir-icon]')) if (drawn !== select && drawn !== this.#chevron && drawn !== this.#label) drawn.remove();
    this.prepend(select);
  }

  /** The label inside the box rests while the choice that cannot be picked is shown, and lifts for any other, and on focus. */
  #lift(select: HTMLSelectElement): void {
    const label = this.#label;
    if (label === undefined) return;
    // With nothing chosen at all, as `value: ""` with no placeholder draws it, the label rests too.
    const picked = select.selectedOptions[0];
    const lifted = this.getAttribute('labelplace') === 'raised' || (picked !== undefined && !picked.disabled) || focusedIn(select) === select;
    label.className = floatingLabel(lifted);
  }

  /** Draws the label inside the box, or takes it away. */
  #name(select: HTMLSelectElement): void {
    const text = this.getAttribute('label') ?? '';
    const place = this.getAttribute('labelplace');
    if (text === '' || (place !== 'inside' && place !== 'raised')) {
      this.#label?.remove();
      this.#label = undefined;
      return;
    }
    if (this.#label === undefined) {
      // A select drawn on a server already holds its label.
      for (const drawn of this.querySelectorAll(':scope > label')) drawn.remove();
      this.#label = document.createElement('label');
    }
    if (this.#label.parentElement !== this) this.prepend(this.#label);
    this.#label.htmlFor = this.getAttribute('field') ?? '';
    this.#label.textContent = text;
    markRequired(this.#label, this.flag('required'));
    this.#lift(select);
  }

  protected override update(): void {
    fieldLook(this);
    this.paint(`ir:relative ir:block ir:min-w-0 ${reaches(this.space(['maxwidth']), this.flag('fullwidth'))}`);
    const select = this.control();
    const size = this.looks(['size']);
    select.className = `${size === '' ? FIELD_CLASSES : FIELD_CLASSES.replace('ir:text-ir-size-body', size)} ir:appearance-none ir:cursor-pointer ${this.getAttribute('labelplace') === 'inside' ? 'ir:has-[option:checked:disabled]:text-transparent ir:focus:has-[option:checked:disabled]:text-ir-muted ir:[&>option]:text-ir-ink' : 'ir:has-[option:checked:disabled]:text-ir-muted'} ir:pe-[calc(var(--space-3)+var(--icon-size)+var(--space-2))]`;
    // The arrow at the end is drawn here, so every brand shows the same one. A press on it goes through to the select.
    const arrow = this.getAttribute('arrowicon') || 'down';
    if (this.#chevron === undefined || this.#chevron.parentElement !== this || this.#chevron.getAttribute('data-ir-icon') !== arrow) {
      this.#chevron?.remove();
      this.#chevron = drawIcon(arrow);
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
    this.#name(select);
  }
}

reflect(IrSelect);
