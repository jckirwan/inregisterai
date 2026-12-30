import { nextId } from './ids.ts';
import { IrBlock, reflect } from './base.ts';
import { FIELD_CLASSES, fieldLook, floatingLabel, markRequired, reaches, typedFace, wireControl } from './field.ts';
import { drawIcon } from './icons.ts';
import { focusedIn } from './root.ts';

/** Room at the end of a field that opens a list, so typed words never run under its arrow. */
const ROOM = 'ir:pe-[calc(var(--space-3)+var(--icon-size)+var(--space-2))]';

/**
 * The field drawn as a box round its input and what stands at its ends: the box takes the field's edge, surface and ring, and
 * the input inside has none of its own. The `data-ir-field-box` rules in the stylesheet follow the input's own state.
 */
const BOX = 'ir:ir-frame-field ir:flex ir:w-full ir:min-w-0 ir:min-h-ir-field ir:items-center ir:gap-ir-2 ir:rounded-ir-control ir:bg-ir-field-surface ir:px-ir-field-x ir:has-[[data-ir-affix=end]_button]:pe-ir-1';
const IN_BOX = 'ir:min-w-0 ir:flex-1 ir:self-stretch ir:border-0 ir:bg-transparent ir:px-0 ir:outline-none ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink ir:py-ir-2';
const ENDS = ['start', 'end'] as const;

/** The one input of a code drawn in boxes (0117). It lies over the boxes, and `[data-ir-code]` in the stylesheet sets one digit in the middle of each. */
const IN_CODE = 'ir:absolute ir:inset-y-0 ir:start-0 ir:p-0 ir:tabular-nums ir:border-0 ir:bg-transparent ir:outline-none ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink';
const CODE_BOX = 'ir:ir-frame-field ir:min-w-0 ir:flex-1 ir:min-h-ir-field ir:rounded-ir-control ir:bg-ir-field-surface';
/** More than this is not drawn in boxes, but as a plain field. The card says the same to the check. */
const MOST_BOXES = 12;

/** Where the label sits: above the field, or inside it as a floating label that lifts onto the border once the field has focus or words. */
const PLACES = ['above', 'inside', 'raised'] as const;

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
 * Slots: `start` and `end`. Props: `name`, `value`, `kind`, `autocomplete`, `field`, `suggestions`, `minlength`, `maxlength`, `digits`, `maxwidth`, `gap`, `size`, `tracking`, `face`, `labelunseen`, `fullwidth`, `boxes`. Text slots: `label` (required), `placeholder`, `invalid`.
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
 * With `boxes` (0117) a code of `maxlength` digits is drawn in that many boxes. It is still one input, so a paste, a code the
 * phone offers, the arrows and a screen reader all work as in any field.
 *
 * With no label the field is not drawn at all, so there is never an unlabelled input.
 */
export class IrTextField extends IrBlock {
  static readonly observedAttributes = ['label', 'placeholder', 'value', 'name', 'kind', 'autocomplete', 'field', 'suggestions', 'minlength', 'maxlength', 'digits', 'invalid', 'required', 'expands', 'density', 'disabled', 'reason', 'readonly', 'tap', 'maxwidth', 'labelplace', 'paddingblock', 'labelsize', 'labelweight', 'labelleading', 'gap', 'size', 'tracking', 'face', 'labelunseen', 'look', 'fullwidth', 'boxes'] as const;

  declare label: string;
  declare name: string;
  declare kind: string;
  declare autocomplete: string;
  declare field: string;
  declare suggestions: string;

  #label: HTMLLabelElement | undefined;
  #input: HTMLInputElement | undefined;
  #arrow: HTMLElement | undefined;
  #box: HTMLDivElement | undefined;
  #code: HTMLDivElement | undefined;
  #framed = 'field';
  #loose = false;
  #ends: Record<(typeof ENDS)[number], HTMLSpanElement> | undefined;
  #own = '';
  #floating = false;
  #applied: string | null = null;
  /** The browser's message on the field is this block's own, so it is this block's to take off again. */
  #refused = false;

  /** What is typed in the field right now. */
  get value(): string {
    return this.#input?.value ?? '';
  }

  set value(next: string | null | undefined) {
    if (this.#input !== undefined) {
      this.#input.value = next ?? '';
      this.#lift();
    }
    // Set before the input is made, as React does on the first draw, it is the value to start with.
    else if (next === null || next === undefined) this.removeAttribute('value');
    else this.setAttribute('value', next);
  }

  /** What the page put in each end, where it is now: beside the input's parts, or already in the box. */
  #held(end: (typeof ENDS)[number]): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>(`:scope > [data-ir-slot="${end}"], :scope > [data-ir-field-box] > [data-ir-affix] > [data-ir-slot="${end}"]`)];
  }

  /** Makes the box round the input and moves what each end holds into its place. Nothing that stays where it is is touched. */
  #frame(start: readonly HTMLElement[], end: readonly HTMLElement[]): void {
    const input = this.#input as HTMLInputElement;
    if (this.#box === undefined || this.#ends === undefined) {
      const box = document.createElement('div');
      box.setAttribute('data-ir-field-box', '');
      box.className = BOX;
      // A press on the box, or on a unit or an icon in it, is a press on the field.
      box.addEventListener('pointerdown', event => {
        if ((event.target as Element).closest('button, a, input') !== null) return;
        event.preventDefault();
        this.#input?.focus();
      });
      const made = (name: string): HTMLSpanElement => {
        const span = document.createElement('span');
        span.setAttribute('data-ir-affix', name);
        span.className = 'ir:flex ir:shrink-0 ir:items-center ir:gap-ir-1 ir:text-ir-muted ir:empty:hidden';
        return span;
      };
      this.#box = box;
      this.#ends = { start: made('start'), end: made('end') };
    }
    const places = this.#ends;
    if (input.parentElement !== this.#box) this.#box.replaceChildren(places.start, input, ...(this.#arrow === undefined ? [] : [this.#arrow]), places.end);
    for (const [name, held] of [['start', start], ['end', end]] as const) {
      for (const one of held) {
        if (one.parentElement !== places[name]) places[name].append(one);
        // Words and icons describe the field; a button says its own name.
        if (one.localName === 'ir-button' || one.localName === 'ir-toggle-button') continue;
        if (one.id === '') one.id = nextId('ir-affix');
        one.setAttribute('data-ir-said', '');
      }
    }
    if (this.#box.parentElement !== this) this.append(this.#box);
    // The box is the field a person sees, so a density step is its height. The base sets it on the input, which the box holds.
    const step = this.scaleStep('density', '');
    this.#box.className = step === '' ? BOX : `${BOX} ir-density-${step}`;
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
      // Only digits go in, so a letter never takes a box and a code copied with a space or a hyphen lands whole.
      input.addEventListener('beforeinput', event => {
        if (this.#framed === 'code' && event.inputType === 'insertText' && /\D/.test(event.data ?? '')) event.preventDefault();
      });
      for (const name of ['focus', 'input']) input.addEventListener(name, () => this.#fit());
      input.addEventListener('paste', event => {
        const words = event.clipboardData?.getData('text') ?? '';
        const digits = words.replace(/\D/g, '');
        if (this.#framed !== 'code' || input.readOnly || digits === words) return;
        event.preventDefault();
        // The browser puts them in as if they were typed, so it still stops at the last box, undoes, and says the field changed.
        if (digits !== '') document.execCommand('insertText', false, digits);
      });
      this.#code = code;
    }
    const code = this.#code;
    if (input.parentElement !== code) {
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
    code.style.setProperty('container-type', 'inline-size');
    code.style.setProperty('width', `calc(${count} * (var(--field-height) + var(--space-2)) - var(--space-2))`);
    input.style.setProperty('--ir-pitch', `calc((100cqi + var(--space-2)) / ${count})`);
    input.style.setProperty('width', 'calc(100% + var(--ir-pitch))');
    // Off, each box has the dashed edge every disabled control has.
    const off = this.flag('disabled');
    for (const box of code.querySelectorAll('span')) box.className = off ? `${CODE_BOX} ir:border-dashed` : CODE_BOX;
    if (off) code.style.setProperty('--field-line', 'var(--color-disabled)');
    else code.style.removeProperty('--field-line');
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
    const lifted = this.getAttribute('labelplace') === 'raised' || focusedIn(input) === input || input.value !== '' || this.#held('start').length > 0;
    label.className = `${floatingLabel(lifted)} ${this.looks(['tracking'])}`;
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
    if (words === null || words === '' || !(found.tooShort || found.patternMismatch || found.typeMismatch)) return;
    input.setCustomValidity(words);
    this.#refused = true;
  }

  protected override update(): void {
    fieldLook(this);
    const expands = this.flag('expands');
    // A field that opens a list lays its input and its arrow in one grid cell, so the arrow is in the middle of the input
    // whatever its height, with nothing measured.
    const inside = this.choice('labelplace', PLACES, 'above') !== 'above';
    // With no label drawn, the grid's empty first row would still keep its gap, so a field that opens a list has none.
    const unseen = this.flag('labelunseen');
    const apart = unseen && expands ? '' : `${this.scaleStep('gap', '') === '' ? 'ir:gap-ir-2' : ''} ${this.space(['gap'])}`;
    this.paint(`${expands ? 'ir:grid ir:min-w-0' : 'ir:flex ir:min-w-0 ir:flex-col'} ${apart} ${inside ? 'ir:relative' : ''} ${reaches(this.space(['maxwidth']), this.flag('fullwidth'))}`);
    const text = this.getAttribute('label') ?? '';
    if (text === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;

    const start = this.#held('start');
    const end = this.#held('end');
    const boxed = start.length + end.length > 0;
    // What the page shows later goes in the box too.
    this.watchChildren(() => {
      if (this.querySelector(':scope > [data-ir-slot]') !== null) this.redraw();
    });
    // The input is made once and kept: when the words come back, the same one goes back (0053).
    const most = this.count('maxlength') ?? 0;
    const cells = this.flag('boxes') && !boxed && most <= MOST_BOXES ? most : 0;
    const spread = cells > 0 && this.#code?.parentElement === this && this.#input?.parentElement === this.#code;
    if (!boxed && !spread && this.#label !== undefined && this.#input !== undefined && this.#input.parentElement !== this) this.replaceChildren(this.#label, this.#input, ...(expands && this.#arrow !== undefined ? [this.#arrow] : []));
    if (this.#label === undefined || this.#input === undefined) {
      this.#own = nextId('ir-text-field');
      const label = document.createElement('label');
      label.className = 'ir:font-ir-body ir:text-ir-size-small ir:font-medium ir:text-ir-ink';
      const input = document.createElement('input');
      input.className = FIELD_CLASSES;
      for (const name of ['focus', 'blur', 'input']) input.addEventListener(name, () => this.#lift());
      input.addEventListener('input', () => this.#judge());
      input.addEventListener('change', event => {
        // The browser's own change event carries no value. Stop it here and raise the declared one.
        event.stopPropagation();
        this.raise('change', { value: input.value });
      });
      // What the page put at the ends stays; anything drawn before, such as a server's parts, goes.
      for (const child of [...this.children]) if (!child.hasAttribute('data-ir-slot') && !child.hasAttribute('data-ir-field-box')) child.remove();
      this.prepend(label, input);
      // A server's box goes too: what was in it is already held, and goes in the new one.
      for (const box of this.querySelectorAll(':scope > [data-ir-field-box]')) box.remove();
      this.#framed = 'field';
      this.#label = label;
      this.#input = input;
    }

    if (boxed) this.#frame(start, end);
    else if (this.#box !== undefined && this.#box.parentElement === this) {
      this.#box.replaceWith(this.#input);
      this.#box.replaceChildren();
    }
    if (cells > 0) this.#spread(this.#input, cells);
    else if (this.#code !== undefined) {
      this.#code.remove();
      for (const name of ['--ir-pitch', 'width']) this.#input.style.removeProperty(name);
    }
    // The box carries the edge, so the input in it takes none of the field's own look. Its classes for a face, a size, room
    // and density are added below and by the base, so only the frame is swapped, and only when it changes.
    const frame = boxed ? 'box' : cells > 0 ? 'code' : 'field';
    if (this.#framed !== frame) {
      this.#framed = frame;
      for (const name of `${FIELD_CLASSES} ${IN_BOX} ${IN_CODE}`.split(' ')) this.#input.classList.remove(name);
      for (const name of (boxed ? IN_BOX : cells > 0 ? IN_CODE : FIELD_CLASSES).split(' ')) this.#input.classList.add(name);
    }
    // The page's own name for the field wins. Without one the field names itself.
    const id = this.getAttribute('field') || this.#own;
    wireControl(this.#input, id);
    this.#label.htmlFor = id;
    this.#label.textContent = text;
    markRequired(this.#label, this.flag('required'));
    // The room above and below the words, and the label's own size, weight and leading, are steps of the brand's scales (0063).
    const block = this.scaleStep('paddingblock', '');
    for (const name of [...this.#input.classList]) if (name.startsWith('ir-paddingblock-')) this.#input.classList.remove(name);
    this.#input.classList.toggle('ir:py-ir-2', block === '');
    if (block !== '') this.#input.classList.add(`ir-paddingblock-${block}`);
    // The size of the typed words and their tracking are steps too. Left out, the field keeps the brand's body size and no tracking of its own.
    for (const name of [...this.#input.classList]) if (name.startsWith('ir-size-') || name.startsWith('ir:md:ir-size-') || name.startsWith('ir:lg:ir-size-') || name.startsWith('ir-tracking-')) this.#input.classList.remove(name);
    const typed = this.looks(['size', 'tracking']);
    this.#input.classList.toggle('ir:text-ir-size-body', this.scaleStep('size', '') === '' && this.perScreen('size') === '');
    for (const name of typed.split(' ')) if (name !== '') this.#input.classList.add(name);
    typedFace(this.#input, this.scaleStep('face', ''));
    const own = ['size', 'weight', 'leading'].map(name => (this.scaleStep(`label${name}`, '') === '' ? '' : `ir-${name}-${this.scaleStep(`label${name}`, '')}`));
    this.#label.className = `ir:font-ir-body ${own[0] === '' ? 'ir:text-ir-size-small' : ''} ${own[1] === '' ? 'ir:font-medium' : ''} ir:text-ir-ink ${own.join(' ')} ${this.looks(['tracking'])}`.replace(/\s+/g, ' ').trim();
    if (unseen) this.#label.className = 'ir:sr-only';
    this.#floating = inside && !unseen;
    this.pass(this.#input, 'list', this.getAttribute('suggestions'));
    // A placeholder is a short example in the empty field, never its name: the label is (issue 228).
    this.pass(this.#input, 'placeholder', this.getAttribute('placeholder'));
    // The starting value is handed over only when the page changes it, so what a person typed is kept.
    const value = this.getAttribute('value');
    if (value !== this.#applied) {
      this.#applied = value;
      if (value !== null) this.#input.value = value;
    }
    // After the value is in, so a label inside the field never sits on words the page gave (issue 375).
    this.#lift();
    this.#input.name = this.getAttribute('name') ?? '';
    this.#input.required = this.flag('required');
    this.pass(this.#input, 'readonly', this.flag('readonly') ? 'readonly' : null);
    this.#input.classList.toggle('ir:row-start-2', expands && !boxed);
    this.#input.classList.toggle('ir:col-start-1', expands && !boxed);
    this.#input.classList.toggle(ROOM, expands && !boxed);
    if (expands && this.#arrow === undefined) {
      this.#arrow = drawIcon('down');
      this.#arrow.classList.add('ir:pointer-events-none', 'ir:row-start-2', 'ir:col-start-1', 'ir:self-center', 'ir:justify-self-end', 'ir:me-ir-3', 'ir:text-ir-ink');
    }
    if (expands && this.#arrow !== undefined && this.#arrow.parentElement !== this.#input.parentElement) this.#input.after(this.#arrow);
    if (!expands) this.#arrow?.remove();
    const kind = this.choice('kind', KINDS, 'text');
    const hints = KIND_HINTS[kind];
    this.#input.type = kind;
    const digits = this.flag('digits');
    this.pass(this.#input, 'inputmode', digits ? 'numeric' : hints.mode);
    this.pass(this.#input, 'pattern', digits ? '[0-9]*' : null);
    this.pass(this.#input, 'minlength', this.count('minlength'));
    this.pass(this.#input, 'maxlength', this.count('maxlength'));
    // A purpose the page names wins over the one the kind implies. Anything that is not a known purpose is ignored.
    const asked = this.getAttribute('autocomplete');
    const purpose = PURPOSES.find(option => option === asked);
    this.pass(this.#input, 'autocomplete', purpose ?? hints.autocomplete);
    this.pass(this.#input, 'enterkeyhint', hints.enter);
    this.pass(this.#input, 'autocapitalize', hints.plain === true ? 'off' : null);
    this.pass(this.#input, 'spellcheck', hints.plain === true ? 'false' : null);
    this.#judge();
  }
}

reflect(IrTextField);
