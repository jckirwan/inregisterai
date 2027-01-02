import { SECRET_MARK } from '../contract/controls.ts';
import { nextId } from './ids.ts';
import { IrBlock, reflect } from './base.ts';
import { FIELD_CLASSES, FieldBox, PLACES, describeField, fieldLook, held, floatingLabel, holdLabel, labelId, markRequired, reaches, tonedLabel, typedFace, wireControl } from './field.ts';
import { drawIcon, stepIcon } from './icons.ts';
import { dateShape } from './read-date.ts';
import { maskShape, plainOf, sendPlain, shaped, signedShape, stepped, thousandsShape, type Shape } from './mask.ts';
import { suggestionsId } from './options.ts';
import { focusedIn, rootOf } from './root.ts';

/** Room at the end of a field that opens a list, so typed words never run under its arrow. */
const ROOM = 'ir:pe-[calc(var(--space-3)+var(--icon-size)+var(--space-2))]';

const IN_BOX = 'ir:min-w-0 ir:flex-1 ir:self-stretch ir:border-0 ir:bg-transparent ir:px-0 ir:outline-none ir:font-ir-body ir:text-ir-size-body ir:text-[color:var(--field-text,var(--color-text))] ir:py-ir-2';

/** The one input of a code drawn in boxes (0117). It lies over the boxes, and `[data-ir-code]` in the stylesheet sets one digit in the middle of each. */
const IN_CODE = 'ir:absolute ir:inset-y-0 ir:start-0 ir:p-0 ir:tabular-nums ir:border-0 ir:bg-transparent ir:outline-none ir:font-ir-body ir:text-ir-size-body ir:text-[color:var(--field-text,var(--color-text))]';
const CODE_BOX = 'ir:ir-frame-field ir:min-w-0 ir:flex-1 ir:min-h-ir-field ir:rounded-ir-control ir:bg-ir-field-surface';
/** More than this is not drawn in boxes, but as a plain field. The card says the same to the check. */
const MOST_BOXES = 12;

const KINDS = ['text', 'email', 'search', 'tel', 'url', 'password'] as const;

type Kind = (typeof KINDS)[number];

/** The only values a field may be told it asks for. They are the autofill names a browser knows (WCAG 1.3.5). */
const PURPOSES = [
  'name',
  'given-name',
  'family-name',
  'organization',
  'organization-title',
  'email',
  'tel',
  'url',
  'username',
  'new-password',
  'current-password',
  'one-time-code',
  'street-address',
  'postal-code',
  'country-name',
  'off',
] as const;

/**
 * What each kind tells the browser, so it offers the right keyboard and the right autofill.
 * `mode` is the on-screen keyboard. `autocomplete` is what autofill may put in.
 * `enter` labels the Enter key of that keyboard. An address, a web address or a password is never spell-checked or capitalised.
 */
const KIND_HINTS: Readonly<Record<Kind, { readonly mode?: string; readonly autocomplete?: string; readonly enter?: string; readonly plain?: boolean }>> = {
  text: {},
  email: { mode: 'email', autocomplete: 'email', plain: true },
  search: { mode: 'search', enter: 'search' },
  tel: { mode: 'tel', autocomplete: 'tel' },
  url: { mode: 'url', autocomplete: 'url', plain: true },
  password: { autocomplete: 'current-password', plain: true },
};

/**
 * `ir-text-field`: one line of typed input with a real `<label>` tied to the `<input>`.
 * Slots: `start` and `end`. Props: `name`, `value`, `kind`, `autocomplete`, `field`, `suggestions`, `minlength`, `maxlength`, `digits`, `maxwidth`, `gap`, `size`, `tracking`, `face`, `labelunseen`, `fullwidth`, `boxes`, `letters`, `boxgroup`, `joined`, `boxgap`, `boxwidth`, `invalidtone`, `wraps`, `mask`, `maskletters`, `restore`, `format`, `decimals`, `step`, `min`, `max`. Text slots: `label` (required), `placeholder`, `invalid`.
 * Event: `change` with `{ value }`.
 *
 * `value` is what the field holds to start with. It is handed to the input only when the page changes it, so what a person
 * typed is kept through any other change. `placeholder` is a short example shown in the empty field; the label names it.
 * `maxwidth`, a step of the brand's maxwidth scale, stops the field short of its row (issue 228).
 *
 * `kind` is `text`, `email`, `search`, `tel`, `url` or `password`. Each one sets the input's own type, the keyboard a phone
 * shows (`inputmode`) and what autofill may fill in (`autocomplete`). A password is hidden as it is typed and offered to
 * a password manager. It has no show button yet: that needs words of its own and a second control.
 *
 * `autocomplete` says what the field asks for, such as `name` or `organization`, so a browser or password manager can fill it in.
 *
 * `minlength`, `maxlength` and `digits` are rules the browser holds the field to (0105). `invalid` is what it says when
 * what was typed does not fit them, or the kind.
 *
 * `field` gives the field a name on the page, so a `field-hint` or `field-error` can be tied to it.
 * `suggestions` is the name of a `suggestions` block whose choices the field offers as you type.
 * `required` says the field must be filled in. `expands` says it opens a list of choices, as a combobox's does: the brand's
 * down symbol sits at the end of the input, in the same grid cell, hidden from a screen reader, and a press on it goes
 * through to the input.
 *
 * With `labelunseen` (issue 357) the label is read out and not drawn, so only the field shows, as with a checkbox's.
 *
 * What the page puts in the `start` and `end` slots stands inside the field's box, before and after what is typed: an icon, a
 * unit in words, or a button such as one that shows a password. Words there are read with the field. A label inside a field
 * with something at its start is always up, since its resting place is taken.
 *
 * With `wraps` (0194) what stands at the start, such as tags, shares lines with the typing and wraps inside the field.
 * With `restore` an unfinished masked value goes back to the last finished one as the person leaves, and `invalid` is read out.
 * With `step` a grouped number moves by it with the Up and Down keys, between `min` and `max`, and says it is a spin button.
 *
 * With `boxes` (0117) a code of `maxlength` digits is drawn in that many boxes. It is still one input, so a paste, a code the
 * phone offers, the arrows and a screen reader all work as in any field.
 *
 * With no label the field is not drawn at all, so there is never an unlabelled input.
 */
export class IrTextField extends IrBlock {
  static readonly observedAttributes = ['fieldpadding', 'label', 'placeholder', 'value', 'name', 'kind', 'autocomplete', 'field', 'suggestions', 'minlength', 'maxlength', 'digits', 'invalid', 'required', 'expands', 'density', 'disabled', 'reason', 'readonly', 'tap', 'maxwidth', 'labelplace', 'paddingblock', 'labelsize', 'labelweight', 'labelleading', 'gap', 'size', 'tracking', 'face', 'labelunseen', 'look', 'fullwidth', 'boxes', 'mask', 'format', 'letters', 'maskletters', 'boxgroup', 'joined', 'boxgap', 'boxwidth', 'invalidtone', 'controlsize', 'currency', 'dateshows', 'datedisplay', 'wraps', 'restore', 'decimals', 'step', 'min', 'max', 'description', 'characters', 'endlook', 'iconsize', 'icontone', 'round', 'labeltone'] as const;

  declare label: string;
  declare name: string;
  declare kind: string;
  declare autocomplete: string;
  declare field: string;
  declare suggestions: string;

  #label: HTMLLabelElement | undefined;
  #input: HTMLInputElement | undefined;
  #arrow: HTMLElement | undefined;
  #box: FieldBox | undefined;
  #code: HTMLDivElement | undefined;
  #framed = 'field';
  #loose = false;
  #own = '';
  #floating = false;
  #applied: string | null = null;
  /** The browser's message on the field is this block's own, so it is this block's to take off again. */
  #refused = false;

  /** The shape of what is typed (0171), and the setting and language it was made from. */
  #shape: Shape | undefined;
  #shapedBy = '';
  /** The plain value the page was last told, or last gave. */
  #said = '';
  /** The last value that filled the shape, which `restore` goes back to. */
  #good = '';
  /** Where `restore` says that it put a value back. */
  #status: HTMLSpanElement | undefined;
  /** Whether this block gave the input its spin button role, so it is this block's to take off. */
  #spins = false;

  /** What is typed in the field right now, without the marks of a mask or a format. */
  get value(): string {
    return this.#input === undefined ? '' : plainOf(this.#input);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.#shape !== undefined && this.#input !== undefined) sendPlain(this.#input);
  }

  /** Called by a `field-label` for this field as it arrives or leaves: an unseen label of its own then stands down, or back up. */
  named(): void {
    if (this.flag('labelunseen')) this.redraw();
  }

  /** Back to how it started, after its form was reset. */
  startAgain(): void {
    if (this.#input === undefined) return;
    this.#write(this.getAttribute('value') ?? '');
    this.#judge();
    this.#lift();
  }

  /** Puts a value in the box, shaped where the field has a shape. */
  #write(value: string): void {
    const input = this.#input as HTMLInputElement;
    const shape = this.#shape;
    input.value = shape === undefined ? value : shape.write(shape.settle?.(value) ?? value);
    this.#said = this.#good = plainOf(input);
    this.#spin();
  }

  /** Whether `restore` is on and what is typed does not fill the shape. */
  #unfinished(): boolean {
    const plain = plainOf(this.#input as HTMLInputElement);
    return this.flag('restore') && this.#shape !== undefined && plain !== '' && !this.#shape.complete(plain);
  }

  /** As the person leaves: fixed decimals are filled in, and with `restore` an unfinished value goes back to the last good one. */
  #settle(): void {
    const input = this.#input as HTMLInputElement;
    const shape = this.#shape as Shape;
    if (this.#unfinished()) {
      input.value = shape.write(this.#good);
      if (this.#status !== undefined) this.#status.textContent = this.getAttribute('invalid');
      this.#judge();
    } else if (shape.settle !== undefined) input.value = shape.write(shape.settle(plainOf(input)));
    this.#spin();
  }

  /** The least, the most and the step of a grouped number, where the use gives them. */
  #number(name: 'step' | 'min' | 'max'): number | undefined {
    const value = Number.parseFloat(this.getAttribute(name) ?? '');
    return Number.isFinite(value) ? value : undefined;
  }

  /** Whether the format is a number: grouped alone, money or a percent. */
  #counted(): boolean {
    return ['thousands', 'money', 'percent'].includes(this.getAttribute('format') ?? '');
  }

  /** A number that steps is a spin button, and says what it is at and its ends. */
  #spin(): void {
    const input = this.#input;
    const on = this.#shape !== undefined && this.#counted() && (this.#number('step') ?? 0) > 0;
    if (input === undefined || (!on && !this.#spins)) return;
    this.#spins = on;
    const plain = plainOf(input);
    this.pass(input, 'role', on ? 'spinbutton' : null);
    this.pass(input, 'aria-valuenow', on && plain !== '' && Number.isFinite(Number(plain)) ? plain : null);
    this.pass(input, 'aria-valuetext', on && input.value !== '' ? input.value : null);
    this.pass(input, 'aria-valuemin', on ? (this.#number('min')?.toString() ?? null) : null);
    this.pass(input, 'aria-valuemax', on ? (this.#number('max')?.toString() ?? null) : null);
  }

  /** Up and Down step a number that has a `step`. */
  #step(event: KeyboardEvent): void {
    const input = this.#input as HTMLInputElement;
    const by = this.#number('step') ?? 0;
    if (!this.#spins || by <= 0 || input.readOnly || this.flag('disabled') || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const shape = this.#shape as Shape;
    const next = stepped(plainOf(input), event.key === 'ArrowUp' ? by : -by, this.#number('min'), this.#number('max'));
    input.value = shape.write(shape.settle?.(next) ?? next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    this.#tell();
  }

  /** Tells the page the value, when it is not the one it has. Writing shaped words can keep the browser from raising change. */
  #tell(): void {
    const input = this.#input as HTMLInputElement;
    // A shape that waits for the field to be left is put on now.
    if (this.#shape?.later === true && !input.readOnly) input.value = this.#shape.write(this.#shape.read(input.value));
    const value = plainOf(input);
    if (value === this.#said) return;
    this.#said = value;
    this.raise('change', { value });
  }

  /** Makes the shape the settings ask for, and shapes anew what is already in the box when it changes. */
  #reshape(): void {
    const input = this.#input as HTMLInputElement;
    const mask = this.getAttribute('mask') ?? '';
    const letters = this.getAttribute('maskletters') ?? '';
    const decimals = this.getAttribute('decimals') === null ? undefined : Math.max(0, Math.min(20, Math.trunc(Number(this.getAttribute('decimals'))) || 0));
    const format = mask === '' ? (this.getAttribute('format') ?? '') : '';
    const shows = this.getAttribute('dateshows') ?? '';
    const display = this.getAttribute('datedisplay') ?? '';
    const currency = format === 'money' ? (this.getAttribute('currency') ?? '') : undefined;
    const signed = format === 'money' || format === 'percent';
    const named = format === 'thousands' ? thousandsShape : signed ? (locale: string, places?: number) => signedShape(locale, currency, places) : format === 'date' ? (locale: string, _decimals?: number) => dateShape(locale, shows, display) : undefined;
    const by = mask !== '' ? `mask ${mask} ${letters}` : named !== undefined ? `${format} ${this.locale()} ${shows} ${display} ${decimals ?? ''} ${currency ?? ''}` : '';
    if (by === this.#shapedBy) return;
    const plain = plainOf(input);
    this.#shapedBy = by;
    this.#shape = mask !== '' ? maskShape(mask, letters) : named?.(this.locale(), decimals);
    input.value = this.#shape?.write(plain) ?? plain;
    this.#said = this.#good = plainOf(input);
    if (this.#shape !== undefined) sendPlain(input);
  }

  set value(next: string | null | undefined) {
    if (this.#input !== undefined) {
      this.#write(next ?? '');
      this.#lift();
      this.#marks();
    }
    // Set before the input is made, as React does on the first draw, it is the value to start with.
    else if (next === null || next === undefined) this.removeAttribute('value');
    else this.setAttribute('value', next);
  }

  /**
   * Draws `count` empty boxes with the one input over them. The boxes are a picture, hidden from a screen reader, which meets
   * one field. A code is written from left to right in every language.
   */
  #spread(input: HTMLInputElement, count: number): void {
    if (this.#code === undefined) {
      const code = document.createElement('div');
      code.setAttribute('data-ir-field-box', '');
      code.setAttribute('data-ir-code', '');
      code.className = 'ir:relative ir:flex ir:max-w-full ir:gap-ir-2 ir:rounded-ir-control';
      code.dir = 'ltr';
      // Only what the code takes goes in, so nothing else takes a box and a code copied with a space or a hyphen lands whole.
      input.addEventListener('beforeinput', event => {
        if (this.#framed !== 'code' || event.inputType !== 'insertText') return;
        if (this.#kept(event.data ?? '') !== (event.data ?? '')) event.preventDefault();
        else this.#over(input);
      });
      input.addEventListener('keydown', event => {
        if (this.#framed !== 'code' || input.readOnly || event.isComposing) return;
        // With the whole code chosen, the browser's own delete clears every box from wherever the caret is.
        if (event.key === 'Backspace' && (event.metaKey || event.ctrlKey)) input.select();
        // Chosen before the browser asks whether there is room, which a full code has none of.
        else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey && this.#kept(event.key) === event.key) this.#over(input);
      });
      for (const name of ['focus', 'input']) input.addEventListener(name, () => this.#fit());
      input.addEventListener('input', () => this.#marks());
      input.addEventListener('paste', event => {
        const words = event.clipboardData?.getData('text') ?? '';
        const kept = this.#kept(words);
        if (this.#framed !== 'code' || input.readOnly) return;
        // A pasted code takes the place of the one there, wherever the caret is.
        if (kept !== '') input.select();
        if (kept === words) return;
        event.preventDefault();
        // The browser puts them in as if they were typed, so it still stops at the last box, undoes, and says the field changed.
        if (kept !== '') document.execCommand('insertText', false, kept);
      });
      this.#code = code;
    }
    const code = this.#code;
    if (input.parentElement !== code) {
      input.setAttribute('data-ir-framed', '');
      code.replaceChildren(input);
      this.append(code);
    }
    const drawn = this.#loose ? 1 : count;
    while (code.childElementCount - 1 > drawn) code.lastElementChild?.remove();
    while (code.childElementCount - 1 < drawn) {
      const box = document.createElement('span');
      box.setAttribute('aria-hidden', 'true');
      code.append(box);
    }
    // A box is as wide as the brand's fields are tall, or less where the row is narrower. A digit's room is its box and the gap after it.
    const joined = this.flag('joined');
    const step = this.scaleStep('boxgap', '');
    const gap = joined ? '0px' : step === '' ? '' : `var(--space-${step})`;
    // The class is important, so it would beat a gap set below.
    code.classList.toggle('ir:gap-ir-2', gap === '');
    if (gap === '') {
      code.style.removeProperty('--ir-gap');
      code.style.removeProperty('gap');
    } else {
      code.style.setProperty('--ir-gap', gap);
      code.style.setProperty('gap', 'var(--ir-gap)');
    }
    code.toggleAttribute('data-ir-joined', joined);
    for (const name of [...code.classList]) if (name.startsWith('ir-boxwidth-')) code.classList.remove(name);
    const wide = this.space(['boxwidth']).trim();
    const space = 'var(--ir-gap, var(--space-2))';
    if (wide === '') code.style.setProperty('width', `calc(${count} * (var(--field-height) + ${space}) - ${space})`);
    else {
      // The class only names the step's length; the width reads it.
      code.classList.add(...wide.split(' '));
      code.style.setProperty('width', 'var(--ir-box-width)');
    }
    input.style.setProperty('--ir-pitch', `calc((100cqi + ${space}) / ${count})`);
    // Off, each box has the dashed edge every disabled control has, in the colour the stylesheet gives it there.
    const off = this.flag('disabled');
    const group = this.count('boxgroup') ?? 0;
    code.querySelectorAll('span').forEach((box, at) => {
      box.className = off ? `${CODE_BOX} ir:border-dashed` : CODE_BOX;
      box.toggleAttribute('data-ir-group-end', group > 0 && !this.#loose && (at + 1) % group === 0 && at + 1 < drawn);
      box.toggleAttribute('data-ir-group-start', group > 0 && !this.#loose && at > 0 && at % group === 0);
    });
    this.#marks();
  }

  /** What of some words the code takes. */
  #kept(words: string): string {
    return words.replace(this.flag('letters') ? /[^\p{L}0-9]/gu : this.flag('digits') ? /[^0-9]/g : /(?!)/g, '');
  }

  /** A full code has no room left, so typing over a box replaces what is in it. */
  #over(input: HTMLInputElement): void {
    const at = input.selectionStart;
    if (at !== null && at === input.selectionEnd && at < input.value.length && input.value.length >= (this.count('maxlength') ?? 1)) input.setSelectionRange(at, at + 1);
  }

  /** The placeholder of a code: one of its characters in each empty box, the first where it is shorter than the code. */
  #marks(): void {
    const [input, code] = [this.#input, this.#code];
    if (input === undefined || code === undefined) return;
    const marks = [...(this.getAttribute('placeholder') ?? '')];
    code.querySelectorAll('span').forEach((box, at) => {
      const mark = this.#loose || at < input.value.length ? '' : (marks[at] ?? marks[0] ?? '');
      if (box.textContent !== mark) box.textContent = mark;
      if (marks.length > 0) box.classList.add('ir:flex', 'ir:items-center', 'ir:justify-center', 'ir:font-ir-body', 'ir:text-ir-size-body', 'ir:text-ir-muted');
    });
  }

  /**
   * A person may set their own letter spacing (WCAG 1.4.12), and the digits then no longer sit one in each box. The row is then
   * one long box, so no edge runs through a digit. Looked at when the field is entered and as it changes.
   */
  #fit(): void {
    const [input, code] = [this.#input, this.#code];
    if (input === undefined || code === undefined || this.#framed !== 'code') return;
    const count = this.count('maxlength') ?? 1;
    const loose = parseFloat(getComputedStyle(input).letterSpacing) < code.clientWidth / count / 3;
    if (loose === this.#loose) return;
    this.#loose = loose;
    this.#spread(input, count);
  }

  /** A floating label rests in the field and lifts onto its border while the field has focus or words. A label above the field does not move. */
  #lift(): void {
    const label = this.#label;
    const input = this.#input;
    if (label === undefined || input === undefined || !this.#floating) return;
    const lifted = this.getAttribute('labelplace') === 'raised' || focusedIn(input) === input || input.value !== '' || held(this, 'start').length > 0;
    label.className = `${tonedLabel(floatingLabel(lifted, this.getAttribute('labelplace') === 'within', this.scaleStep('density', '')), this.scaleStep('labeltone', ''))} ${this.looks(['tracking'])}`;
  }

  /**
   * Puts the page's words on a field that does not fit its rules, in place of the browser's. The browser does the checking.
   * An empty field keeps the browser's own words, and a message something else put on the input is left alone.
   */
  #judge(): void {
    const input = this.#input;
    if (input === undefined) return;
    if (this.#refused) {
      input.setCustomValidity('');
      this.#refused = false;
    }
    const words = this.getAttribute('invalid');
    const found = input.validity;
    const plain = plainOf(input);
    const short = this.#shape !== undefined && plain !== '' && !this.#shape.complete(plain);
    if (words === null || words === '' || !(short || found.tooShort || found.patternMismatch || found.typeMismatch)) return;
    input.setCustomValidity(words);
    this.#refused = true;
  }

  /** What the page put at the ends of a field that has lost its label, kept for when it has one again. */
  readonly #away: Element[] = [];

  protected override update(): void {
    const expands = this.flag('expands');
    // A field that opens a list lays its input and its arrow in one grid cell, so the arrow is in the middle of the input
    // whatever its height, with nothing measured.
    const inside = this.choice('labelplace', PLACES, 'above') !== 'above';
    // With no label drawn, the grid's empty first row would still keep its gap, so a field that opens a list has none.
    const unseen = this.flag('labelunseen');
    const apart = unseen && expands ? '' : `${this.scaleStep('gap', '') === '' ? 'ir:gap-ir-2' : ''} ${this.space(['gap'])}`;
    this.paint(`${expands ? 'ir:grid ir:min-w-0' : 'ir:flex ir:min-w-0 ir:flex-col'} ${apart} ${inside ? 'ir:relative' : ''} ${fieldLook(this)} ${this.space(['fieldpadding'])} ${reaches(this.space(['maxwidth']), this.flag('fullwidth'))} ${this.looks(['controlsize'])}`);
    const text = this.getAttribute('label') ?? '';
    if (text === '') {
      // Out of its box first, so the same input goes back, and what the page put at its ends with it, when the words do.
      const ends = [...held(this, 'start'), ...held(this, 'end')];
      if (this.#input !== undefined) this.#box?.unframe(this, this.#input);
      this.#away.push(...ends);
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    if (this.#away.length > 0) {
      if (this.#label !== undefined && this.#input !== undefined) this.append(this.#label, this.#input);
      this.append(...this.#away.splice(0));
    }

    const boxed = held(this, 'start').length + held(this, 'end').length > 0;
    // What the page shows later goes in the box too.
    this.watchChildren(() => {
      if (this.querySelector(':scope > [data-ir-slot]') !== null) this.redraw();
    });
    // The input is made once and kept: when the words come back, the same one goes back (0053).
    const most = this.count('maxlength') ?? 0;
    const cells = this.flag('boxes') && !boxed && most <= MOST_BOXES ? most : 0;
    const spread = cells > 0 && this.#code?.parentElement === this && this.#input?.parentElement === this.#code;
    if (!boxed && !spread && this.#label !== undefined && this.#input !== undefined && this.#input.parentElement !== this && this.#input.parentElement !== this.#box?.box) this.replaceChildren(this.#label, ...this.querySelectorAll(':scope > [data-ir-description]'), this.#input, ...(expands && this.#arrow !== undefined ? [this.#arrow] : []));
    if (this.#label === undefined || this.#input === undefined) {
      this.#own = nextId('ir-text-field');
      const label = document.createElement('label');
      holdLabel(label);
      label.className = 'ir:font-ir-body ir:text-ir-size-small ir:font-medium ir:text-ir-ink';
      const input = document.createElement('input');
      input.className = FIELD_CLASSES;
      // First, so whatever else hears a key sees the shaped words.
      shaped(input, () => this.#shape);
      for (const name of ['focus', 'blur', 'input']) input.addEventListener(name, () => this.#lift());
      input.addEventListener('blur', () => {
        if (this.#shape === undefined) return;
        this.#settle();
        this.#tell();
      });
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.isComposing && this.#shape !== undefined && !this.#unfinished()) this.#tell();
        this.#step(event);
      });
      input.addEventListener('input', () => {
        this.#judge();
        const plain = plainOf(input);
        if (this.#shape !== undefined && (plain === '' || this.#shape.complete(plain))) this.#good = plain;
        if (this.#status !== undefined) this.#status.textContent = '';
        this.#spin();
      });
      input.addEventListener('change', event => {
        // The browser's own change event carries no value. Stop it here and raise the declared one.
        event.stopPropagation();
        // An unfinished value that is about to be put back is not told.
        if (this.#shape !== undefined) {
          if (!this.#unfinished()) this.#tell();
        } else this.raise('change', { value: input.value });
      });
      // What the page put at the ends stays; anything drawn before, such as a server's parts, goes.
      for (const child of [...this.children]) if (!child.hasAttribute('data-ir-slot') && !child.hasAttribute('data-ir-field-box')) child.remove();
      this.prepend(label, input);
      // A server's box goes too. One that holds the page's parts is left for the new box to take them from.
      for (const box of this.querySelectorAll(':scope > [data-ir-field-box]')) if (box.querySelector('[data-ir-slot]') === null) box.remove();
      this.#framed = 'field';
      this.#label = label;
      this.#input = input;
    }

    if (boxed) {
      this.#box ??= new FieldBox(() => this.#input);
      const arrow = this.#arrow === undefined ? [] : [this.#arrow];
      this.#box.frame(this, [this.#input, ...arrow], this.scaleStep('density', ''));
    } else this.#box?.unframe(this, this.#input);
    this.#box?.box.toggleAttribute('data-ir-wraps', this.flag('wraps'));
    // Made before there is anything to say, so a screen reader is listening by then.
    if (this.flag('restore') && this.#status === undefined) {
      this.#status = document.createElement('span');
      this.#status.setAttribute('role', 'status');
      this.#status.className = 'ir:sr-only';
    }
    if (!this.flag('restore')) {
      this.#status?.remove();
      this.#status = undefined;
    } else if (this.#status !== undefined && this.#status.parentElement !== this) this.append(this.#status);
    if (cells > 0) this.#spread(this.#input, cells);
    else if (this.#code !== undefined) {
      this.#code.remove();
      this.#input.style.removeProperty('--ir-pitch');
      if (!boxed) this.#input.removeAttribute('data-ir-framed');
    }
    // The box carries the edge, so the input in it takes none of the field's own look. Its classes for a face, a size, room
    // and density are added below and by the base, so only the frame is swapped, and only when it changes.
    const frame = boxed ? 'box' : cells > 0 ? 'code' : 'field';
    if (this.#framed !== frame) {
      this.#framed = frame;
      for (const name of `${FIELD_CLASSES} ${IN_BOX} ${IN_CODE}`.split(' ')) this.#input.classList.remove(name);
      for (const name of (boxed ? IN_BOX : cells > 0 ? IN_CODE : FIELD_CLASSES).split(' ')) this.#input.classList.add(name);
    }
    describeField(this, this.#input, [...this.children].find(one => one === this.#input || one === this.#code || one.hasAttribute('data-ir-field-box')) ?? null);
    // A field's characters are a step of its card's list, and the stylesheet makes the box that wide.
    const characters = this.count('characters');
    if (characters === undefined) this.style.removeProperty('--ir-characters');
    else this.style.setProperty('--ir-characters', String(characters));
    // The page's own name for the field wins. Without one the field names itself.
    const id = this.getAttribute('field') || this.#own;
    wireControl(this.#input, id);
    // A `field-label` for this field names it, so an unseen label of its own stands down: the name is said once.
    const named = unseen && this.getAttribute('field') !== null && rootOf(this).getElementById(labelId(id)) !== null;
    if (named) this.#label.removeAttribute('for');
    else this.#label.htmlFor = id;
    this.#label.hidden = named;
    this.#label.textContent = text;
    markRequired(this.#label, this.flag('required'));
    // The room above and below the words, and the label's own size, weight and leading, are steps of the brand's scales (0063).
    const block = this.scaleStep('paddingblock', '');
    for (const name of [...this.#input.classList]) if (name.startsWith('ir-paddingblock-')) this.#input.classList.remove(name);
    // At a controlsize step the step's height is the field's, so no room is added above and below the words (0206).
    this.#input.classList.toggle('ir:py-ir-2', block === '' && this.scaleStep('controlsize', '') === '');
    if (block !== '') this.#input.classList.add(`ir-paddingblock-${block}`);
    // The size of the typed words and their tracking are steps too. Left out, the field keeps the brand's body size and no tracking of its own.
    for (const name of [...this.#input.classList]) if (name.startsWith('ir-size-') || name.startsWith('ir:md:ir-size-') || name.startsWith('ir:lg:ir-size-') || name.startsWith('ir-tracking-')) this.#input.classList.remove(name);
    const typed = this.looks(['size', 'tracking']);
    this.#input.classList.toggle('ir:text-ir-size-body', this.scaleStep('size', '') === '' && this.perScreen('size') === '');
    for (const name of typed.split(' ')) if (name !== '') this.#input.classList.add(name);
    typedFace(this.#input, this.scaleStep('face', ''));
    const own = ['size', 'weight', 'leading'].map(name => (this.scaleStep(`label${name}`, '') === '' ? '' : `ir-${name}-${this.scaleStep(`label${name}`, '')}`));
    this.#label.className = `ir:font-ir-body ${own[0] === '' ? 'ir:text-ir-size-small' : ''} ${own[1] === '' ? 'ir:font-medium' : ''} ir:text-ir-ink ${own.join(' ')} ${this.looks(['tracking'])}`.replace(/\s+/g, ' ').trim();
    this.#label.className = tonedLabel(this.#label.className, this.scaleStep('labeltone', ''));
    if (unseen) this.#label.className = 'ir:sr-only';
    this.#floating = inside && !unseen;
    this.pass(this.#input, 'list', suggestionsId(this.getAttribute('suggestions')));
    // A placeholder is a short example in the empty field, never its name: the label is (issue 228).
    this.pass(this.#input, 'placeholder', cells > 0 ? null : this.getAttribute('placeholder'));
    // The starting value is handed over only when the page changes it, so what a person typed is kept.
    this.#reshape();
    const value = this.getAttribute('value');
    if (value !== this.#applied) {
      this.#applied = value;
      if (value !== null) this.#write(value);
    }
    // After the value is in, so a label inside the field never sits on words the page gave (issue 375).
    this.#lift();
    if (cells > 0) this.#marks();
    // A code of letters or a hidden one is set in the code face, whose characters are all one width, so each sits in its box.
    const mono = cells > 0 && (this.flag('letters') || this.getAttribute('kind') === 'password');
    this.#input.classList.toggle('ir:font-ir-code', mono);
    if (mono) this.#input.classList.remove('ir:font-ir-body');
    this.pass(this.#input, 'data-ir-invalid-tone', this.getAttribute('invalidtone') === 'danger' ? 'danger' : null);
    this.#input.name = this.getAttribute('name') ?? '';
    this.#input.required = this.flag('required');
    this.pass(this.#input, 'readonly', this.flag('readonly') ? 'readonly' : null);
    this.#input.classList.toggle('ir:row-start-2', expands && !boxed);
    this.#input.classList.toggle('ir:col-start-1', expands && !boxed);
    this.#input.classList.toggle(ROOM, expands && !boxed);
    const big = this.scaleStep('iconsize', '');
    const toned = this.scaleStep('icontone', '');
    const look = `${big} ${toned}`;
    if (this.#arrow !== undefined && (this.#arrow.getAttribute('data-ir-arrow') ?? ' ') !== look) {
      this.#arrow.remove();
      this.#arrow = undefined;
    }
    // The words keep clear of the arrow at whatever size it is drawn.
    if (expands && big !== '') this.#input.style.setProperty('padding-inline-end', `calc(var(--space-3) + var(--icon-size-${big}) + var(--space-2))`);
    else if (this.#input.style.getPropertyValue('padding-inline-end') !== '') this.#input.style.removeProperty('padding-inline-end');
    if (expands && this.#arrow === undefined) {
      this.#arrow = stepIcon(drawIcon('down'), big, toned);
      this.#arrow.setAttribute('data-ir-arrow', look);
      this.#arrow.classList.add('ir:pointer-events-none', 'ir:row-start-2', 'ir:col-start-1', 'ir:self-center', 'ir:justify-self-end', 'ir:me-ir-3', ...(toned === '' ? ['ir:text-ir-ink'] : []));
    }
    if (expands && this.#arrow !== undefined && this.#arrow.parentElement !== this.#input.parentElement) this.#input.after(this.#arrow);
    if (!expands) this.#arrow?.remove();
    const kind = this.choice('kind', KINDS, 'text');
    const hints = KIND_HINTS[kind];
    this.#input.type = kind;
    // Once a password, always a secret, though the page may show it.
    if (kind === 'password') this.#input.setAttribute(SECRET_MARK, '');
    const digits = this.flag('digits');
    // A mask of digits alone shows number keys, and shaped digits read from left to right in every language.
    const mask = this.getAttribute('mask') ?? '';
    const numbers = digits || (mask !== '' && /^[^A*]*#[^A*]*$/.test(mask.replace(/'[#A*]'/g, '')));
    this.pass(this.#input, 'inputmode', numbers ? 'numeric' : this.#counted() && mask === '' ? 'decimal' : hints.mode);
    this.pass(this.#input, 'dir', this.#shape === undefined || this.#shape.later === true ? null : 'ltr');
    this.pass(this.#input, 'pattern', digits ? '[0-9]*' : this.flag('letters') ? '[\\p{L}0-9]*' : null);
    this.pass(this.#input, 'minlength', this.count('minlength'));
    this.pass(this.#input, 'maxlength', this.count('maxlength'));
    // A purpose the page names wins over the one the kind implies. Anything that is not a known purpose is ignored.
    const asked = this.getAttribute('autocomplete');
    const purpose = PURPOSES.find(option => option === asked);
    this.pass(this.#input, 'autocomplete', purpose ?? hints.autocomplete);
    this.pass(this.#input, 'enterkeyhint', hints.enter);
    const code = hints.plain === true || this.flag('letters');
    this.pass(this.#input, 'autocapitalize', code ? 'off' : null);
    this.pass(this.#input, 'spellcheck', code ? 'false' : null);
    this.#spin();
    this.#judge();
    this.#rounded();
  }

  /** `round`: how round the field's own edge is, such as a pill search field. It goes on whichever part draws the edge. */
  #rounded(): void {
    const step = this.scaleStep('round', '');
    for (const part of [this.#input, this.#box?.box]) {
      if (part === undefined) continue;
      for (const name of [...part.classList]) if (name.startsWith('ir-round-') && name !== `ir-round-${step}`) part.classList.remove(name);
      if (step !== '') part.classList.add(`ir-round-${step}`);
    }
  }
}

reflect(IrTextField);
