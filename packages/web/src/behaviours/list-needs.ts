import { nextId } from '../blocks/ids.ts';

/**
 * What a list drawn by the page lacks beside the browser's own select: a required one that stops its form, and a line of words
 * under it. A list's button is no field, so the browser holds nothing to it. A hidden input beside it does the holding: it is
 * out of the Tab order and the accessibility tree, the focus it would take goes to the list's own control, and its refusal is
 * said in words.
 */

/** A line under a part, tied to a control so it is read with it. */
export class Line {
  #line: HTMLElement | undefined;
  #control: HTMLElement | undefined;

  show(after: Element, control: HTMLElement, words: string, alert: boolean): void {
    if (words === '') return this.drop();
    this.#line ??= Object.assign(document.createElement('span'), { id: nextId('ir-desc') });
    const line = this.#line;
    line.className = `ir:block ir:font-ir-body ir:text-ir-size-small ${alert ? 'ir:text-ir-danger' : 'ir:text-ir-muted'}`;
    if (alert) line.setAttribute('role', 'alert');
    else line.removeAttribute('role');
    if (line.textContent !== words) line.textContent = words;
    if (line.previousElementSibling !== after) after.after(line);
    this.#control = control;
    const tied = (control.getAttribute('aria-describedby') ?? '').split(' ').filter(id => id !== '');
    if (!tied.includes(line.id)) control.setAttribute('aria-describedby', [...tied, line.id].join(' '));
  }

  drop(): void {
    const line = this.#line;
    if (line === undefined) return;
    const rest = (this.#control?.getAttribute('aria-describedby') ?? '').split(' ').filter(id => id !== '' && id !== line.id);
    if (rest.length > 0) this.#control?.setAttribute('aria-describedby', rest.join(' '));
    else this.#control?.removeAttribute('aria-describedby');
    line.remove();
    this.#line = undefined;
  }
}

export interface Needed {
  /** The part the hidden input and the words stand after. */
  readonly after: Element;
  /** Where the focus goes and what reads the words. */
  readonly control: HTMLElement;
  /** What is chosen, joined; empty while nothing is. */
  readonly value: string;
  /** The words said when nothing is chosen. Empty, the browser's own. */
  readonly words: string;
  readonly field: string;
}

export class Required {
  readonly #input = document.createElement('input');
  readonly #line = new Line();
  #now: Needed | undefined;

  constructor() {
    const input = this.#input;
    input.required = true;
    input.tabIndex = -1;
    input.autocomplete = 'off';
    input.className = 'ir:sr-only';
    input.setAttribute('aria-hidden', 'true');
    // Anything that goes to the field it refused goes to the list's own control.
    input.focus = (options?: FocusOptions) => this.#now?.control.focus(options);
    input.addEventListener('invalid', event => {
      // A `field-error` with `atsend` hears it first, and says it.
      if (event.defaultPrevented || this.#now === undefined) return;
      event.preventDefault();
      const { after, control } = this.#now;
      control.setAttribute('aria-invalid', 'true');
      this.#line.show(after, control, input.validationMessage, true);
      const first = [...(input.form?.elements ?? [])].find(one => (one as HTMLInputElement).willValidate && !(one as HTMLInputElement).validity.valid);
      if (first === input) control.focus();
    });
  }

  hold(needed: Needed): void {
    this.#now = needed;
    const input = this.#input;
    const { after, control, value, words, field } = needed;
    if (input.previousElementSibling !== after) after.after(input);
    if (field === '') delete input.dataset['irStandsFor'];
    else input.dataset['irStandsFor'] = field;
    const was = input.value;
    // The value is its own start, so a reset of the form does not empty a list that still shows a choice.
    input.defaultValue = value;
    input.value = value;
    input.setCustomValidity(value === '' ? words : '');
    input.disabled = control.getAttribute('aria-disabled') === 'true' || (control as HTMLButtonElement).disabled === true;
    control.setAttribute('aria-required', 'true');
    if (value === '') return;
    this.#line.drop();
    // A `field-error` for this field takes its words down.
    if (was === '') input.dispatchEvent(new CustomEvent('ir-filled', { bubbles: true }));
  }

  drop(): void {
    this.#line.drop();
    this.#now?.control.removeAttribute('aria-required');
    this.#now = undefined;
    this.#input.remove();
  }
}
