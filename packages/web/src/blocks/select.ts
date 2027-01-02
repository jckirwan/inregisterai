import { reflect } from './base.ts';
import { drawIcon, stepIcon } from './icons.ts';
import { FIELD_CLASSES, IrField, fieldLook, inBox, moveKept, reaches } from './field.ts';
import { holdWidth } from './inline.ts';
import { OPTION_CHANGED, nativeOptions } from './options.ts';

/** The choices of a select: those placed straight in it, and those in a named group. */
const CHOICES = ':scope > ir-option, :scope > ir-option-group > ir-option';

/**
 * `ir-select`: pick one from a list. Props: `field`, `name`, `value`, `required`, `maxwidth`. Slot: `options` (`option` blocks).
 * Text slots: `label`, `placeholder`. Event: `change` with `{ value }`.
 *
 * With `value: ""` and no placeholder nothing is chosen and no words show; its `field-label` still names it.
 * `placeholder` is drawn as a first choice with no value that cannot be picked, so the select shows it until a person picks.
 * `maxwidth`, a step of the brand's maxwidth scale, stops the select short of its row (issue 228).
 * `paddingblock` is the room above and below its words, so a select can be as low as the brand's field height.
 * With `labelplace: inside` and a `label`, it draws its own label in its box, as a text field does: resting while the
 * placeholder is picked, and lifted onto the border once there is a choice.
 * With `labelplace: raised` it stays lifted, whatever is picked.
 *
 * With `multiple` it is the browser's standing list, `rows` choices tall, with `chosen` picked to start with. `change` then
 * gives `value`, the first picked, and `values`, all of them.
 *
 * It draws the browser's own `<select>`, with a real `<option>` for each `option` block it was given.
 */
export class IrSelect extends IrField<HTMLSelectElement> {
  static readonly observedAttributes = ['fieldpadding', 'field', 'name', 'value', 'required', 'density', 'disabled', 'reason', 'tap', 'maxwidth', 'placeholder', 'label', 'labelplace', 'look', 'fullwidth', 'size', 'arrowicon', 'multiple', 'chosen', 'rows', 'iconsize', 'icontone', 'controlsize', 'description', 'endlook', 'labeltone', 'paddingblock', 'boxwidth'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare required: string;
  declare arrowicon: string;
  declare iconsize: string;
  declare icontone: string;

  /** The setting that says what is picked, and the way the page drawer shows it again after a save that did not work (0093). */
  readonly turns = 'value';

  /** The `chosen` setting last put on the list, so what a person picked since is kept. */
  #given: string | undefined;

  protected override said(select: HTMLSelectElement): Readonly<Record<string, unknown>> {
    return select.multiple ? { value: select.value, values: [...select.selectedOptions].map(one => one.value) } : super.said(select);
  }

  /** The `chosen` setting, as a list or as JSON in the attribute. */
  #chosen(): readonly string[] {
    let given: unknown = (this as unknown as { chosen: unknown }).chosen;
    if (typeof given === 'string') {
      try {
        given = given.trim() === '' ? [] : (JSON.parse(given) as unknown);
      } catch {
        given = [];
      }
    }
    return Array.isArray(given) ? given.map(String) : [];
  }

  #pick(select: HTMLSelectElement, values: readonly string[]): void {
    for (const option of select.options) option.selected = values.includes(option.value);
  }

  override startAgain(): void {
    if (this.flag('multiple')) this.#pick(this.control(), this.#chosen());
    else super.startAgain();
  }

  putBack(value: unknown): void {
    this.show(value);
    // With nothing picked it shows its first choice, as it does when it is first drawn.
    const select = this.control();
    if (select.selectedIndex < 0 && (value === undefined || value === null || value === '')) select.selectedIndex = 0;
    this.lift();
  }

  #drawn = false;
  #chevron: HTMLElement | undefined;
  /** Holds the select and its arrow together, where a label above or a box means the arrow cannot be placed against the block. */
  #mid: HTMLSpanElement | undefined;
  /** The choices last drawn, so one shown or taken away later is seen. */
  #choices: readonly Element[] = [];

  protected override make(): HTMLSelectElement {
    const select = document.createElement('select');
    this.addEventListener(OPTION_CHANGED, event => {
      event.stopPropagation();
      this.redraw();
    });
    this.#drawn = false;
    return select;
  }

  protected override place(select: HTMLSelectElement): void {
    // A select drawn on a server already holds one, with its arrow. This one takes their place (issue 421).
    for (const drawn of this.querySelectorAll(':scope > select, :scope > [data-ir-mid], :scope > [data-ir-icon]:not([data-ir-slot])')) if (drawn !== select && drawn !== this.#chevron) drawn.remove();
    this.prepend(select);
  }

  /** The label inside the box rests while the choice that cannot be picked is shown, and lifts for any other. */
  protected override filled(select: HTMLSelectElement): boolean {
    // With nothing chosen at all, as `value: ""` with no placeholder draws it, the label rests too.
    const picked = select.selectedOptions[0];
    return picked !== undefined && !picked.disabled;
  }

  /** A `when` or a list may add or take away a choice after the first draw, and the native list follows. */
  #watchChoices(): void {
    this.watchChildren(() => {
      const now = this.querySelectorAll(CHOICES);
      const changed = now.length !== this.#choices.length || [...now].some((one, index) => one !== this.#choices[index]);
      if (changed || this.querySelector(':scope > [data-ir-slot="start"], :scope > [data-ir-slot="end"]') !== null) this.redraw();
    });
  }

  protected override update(): void {
    this.#watchChoices();
    this.paint(`${this.labelPlace() === 'above' ? this.shape() : 'ir:relative ir:block'} ir:min-w-0 ${fieldLook(this)} ${this.space(['fieldpadding'])} ${reaches(this.space(['maxwidth']), this.flag('fullwidth'))} ${this.looks(['controlsize'])}`);
    holdWidth(this, this.space(['boxwidth']));
    const select = this.control();
    const several = this.flag('multiple');
    const picks = [...select.selectedOptions].map(one => one.value);
    select.multiple = several;
    this.pass(select, 'size', several ? this.count('rows') : null);
    const size = this.looks(['size']);
    select.className = `${size === '' ? FIELD_CLASSES : FIELD_CLASSES.replace('ir:text-ir-size-body', size)} ir:appearance-none ir:cursor-pointer ${this.labelPlace() === 'inside' || this.labelPlace() === 'within' ? 'ir:ir-select-empty' : 'ir:has-[option:checked:disabled]:text-ir-muted'} ir:pe-[calc(var(--space-3)+var(--icon-size)+var(--space-2))]`;
    // A standing list is the browser's own, with no arrow and no room for one.
    if (several) select.className = `${size === '' ? FIELD_CLASSES : FIELD_CLASSES.replace('ir:text-ir-size-body', size)} ir:cursor-pointer`;
    // At a controlsize step the step's height is the field's, so the room above and below the words is not added to it (0206).
    // A step of room above and below the words takes the place of the field's own, as on a text field.
    const room = this.scaleStep('paddingblock', '');
    if (room !== '' || this.scaleStep('controlsize', '') !== '') select.classList.remove('ir:py-ir-2');
    if (room !== '') select.classList.add(`ir-paddingblock-${room}`);
    // The arrow at the end is drawn here, so every brand shows the same one. A press on it goes through to the select.
    const arrow = this.getAttribute('arrowicon') || 'down';
    const big = this.scaleStep('iconsize', '');
    const toned = this.scaleStep('icontone', '');
    // The words keep clear of the arrow at whatever size it is drawn.
    if (big !== '' && !several) select.style.setProperty('padding-inline-end', `calc(var(--space-3) + var(--icon-size-${big}) + var(--space-2))`);
    else if (select.style.getPropertyValue('padding-inline-end') !== '') select.style.removeProperty('padding-inline-end');
    const look = `${arrow} ${big} ${toned}`;
    if (several) this.#chevron?.remove();
    else if (this.#chevron === undefined || !this.contains(this.#chevron) || this.#chevron.getAttribute('data-ir-arrow') !== look) {
      this.#chevron?.remove();
      this.#chevron = stepIcon(drawIcon(arrow), big, toned);
      this.#chevron.setAttribute('data-ir-arrow', look);
      this.#chevron.classList.add('ir:pointer-events-none', 'ir:absolute', 'ir:end-ir-3', 'ir:top-1/2', 'ir:-translate-y-1/2', ...(toned === '' ? ['ir:text-ir-ink'] : []));
      (select.parentElement ?? this).append(this.#chevron);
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
    this.#choices = [...this.querySelectorAll(CHOICES)];
    // A group among them is read for its choices and not drawn: the browser's list draws the group.
    for (const group of this.querySelectorAll<HTMLElement>(':scope > ir-option-group')) group.hidden = true;
    this.fillWith(select, [...lead, ...nativeOptions(this, true)]);
    if (this.#drawn && [...select.options].some(option => option.value === picked)) select.value = picked;
    else {
      // Drawn for the first time, or its choice has gone: the placeholder shows, if it has one, until a value is handed over.
      if (lead.length > 0) select.selectedIndex = 0;
      this.forgetValue();
    }
    this.#drawn = true;
    if (several) {
      const given = JSON.stringify(this.#chosen());
      this.#pick(select, given === this.#given ? picks : this.#chosen());
      this.#given = given;
    } else {
      this.#given = undefined;
      this.applyValue(select);
    }
    // The reason drawn under a disabled select, and a description over it, make the block taller than the select, so the arrow
    // is then placed against the select alone.
    const taller = (this.flag('disabled') && (this.getAttribute('reason') ?? '') !== '') || (this.getAttribute('description') ?? '') !== '';
    const wrapped = taller || this.labelPlace() === 'above' || this.querySelector('[data-ir-slot="start"], [data-ir-slot="end"]') !== null;
    let middle: HTMLElement = select;
    if (wrapped) {
      this.#mid ??= document.createElement('span');
      this.#mid.setAttribute('data-ir-mid', '');
      this.#mid.className = 'ir:relative ir:flex ir:min-w-0 ir:flex-1';
      if (!this.contains(this.#mid)) this.insertBefore(this.#mid, select.parentElement === this ? select : null);
      if (select.parentElement !== this.#mid) moveKept(this.#mid, select);
      if (!several && this.#chevron !== undefined && this.#chevron.parentElement !== this.#mid) this.#mid.append(this.#chevron);
      middle = this.#mid;
    } else if (this.#mid !== undefined && this.contains(this.#mid)) {
      // As it is drawn with neither: the select and its arrow straight in the block.
      moveKept(this, select, this.#mid);
      if (!several && this.#chevron !== undefined) this.append(this.#chevron);
      this.#mid.remove();
    }
    if (this.furnish(select, middle)) select.className = inBox(select.className);
  }
}

reflect(IrSelect);
