import { IrBlock, reflect } from './base.ts';
import { FIELD_BASE, FieldBox, fieldLook, floatingLabel, held, inBox, labelId, labelPlaceOf, markRequired, reaches, tonedLabel, wireControl } from './field.ts';
import { drawIcon } from './icons.ts';
import { nextId } from './ids.ts';
import { focusedIn, rootOf } from './root.ts';
import { figures, layout, partNames, needed, pasted, range, read, twelveHours, valueOf, type Filled, type Holds, type Part, type Piece, type Shape } from './segments.ts';

/** How far Page Up and Page Down move each part. */
const BIG: Readonly<Record<Part, number>> = { year: 5, month: 3, day: 7, hour: 3, minute: 15, second: 15, period: 1 };

/** The name `Intl` gives each part, in the page's language, so no word is typed. */
const FIELD_NAMES: Readonly<Record<Part, string>> = { year: 'year', month: 'month', day: 'day', hour: 'hour', minute: 'minute', second: 'second', period: 'dayPeriod' };

/** Shown in a part with nothing in it. It is a mark in every language, and a screen reader hears the `emptylabel` words. */
const BLANK = '-';

/** The marks a site may choose to stand between the parts of a date. */
const SEPARATORS: Readonly<Record<string, string>> = { slash: '/', dot: '.', hyphen: '-', space: ' ' };

const DATE_PARTS: ReadonlySet<Part> = new Set<Part>(['year', 'month', 'day']);

/** The pieces with the chosen mark between the parts of the date, and none after its last part. */
function separated(made: readonly Piece[], separator: string | undefined): readonly Piece[] {
  if (separator === undefined) return made;
  const dated = (one: Piece | undefined): boolean => one !== undefined && 'part' in one && DATE_PARTS.has(one.part);
  return made.flatMap((one, index): Piece[] => {
    if ('part' in one || !dated(made[index - 1])) return [one];
    if (dated(made[index + 1])) return [{ mark: separator }];
    // A mark some languages put after a date goes. The one before a time stays as a space.
    return made[index + 1] === undefined ? [] : [{ mark: ' ' }];
  });
}

/** One end: what is filled in, what was typed of the part in hand, and the hidden input that sends it. */
interface End {
  filled: Filled;
  readonly box: HTMLElement;
  readonly send: HTMLInputElement;
  segments: Map<Part, HTMLElement>;
}

/**
 * `ir-segment-field`: a date, a time, or both, typed as separate parts that the brand draws (0179). Props: `field`, `name`,
 * `value`, `holds`, `range`, `end`, `endname`, `order`, `hourcycle`, `seconds`, `step`, `min`, `max`, `required`, `disabled`,
 * `readonly`, `tap`, `maxwidth`, `fullwidth`, `look`, `size`, `separator`, `leadingzero`, `labeltone`. Text slots: `emptylabel`, `startlabel`, `endlabel`, `reason`,
 * and a `...placeholder` for each part.
 * Event: `change` with `{ value, end }`.
 *
 * Each part is a spin button of its own: Up and Down change it by one, Page Up and Page Down by more, Home and End go to its
 * ends, digits fill it and move on, Left and Right move between parts, and Backspace empties it. A part can be edited on a
 * phone, so its keyboard of figures comes up. A pasted date fills every part. What is sent is a hidden input of the browser's
 * own kind, so a form, `required`, `min` and `max` work as with `date-field`.
 */
export class IrSegmentField extends IrBlock {
  static readonly observedAttributes = ['tracking', 'field', 'name', 'value', 'holds', 'range', 'endvalue', 'endname', 'order', 'hourcycle', 'seconds', 'step', 'min', 'max', 'required', 'disabled', 'readonly', 'reason', 'tap', 'maxwidth', 'fullwidth', 'look', 'size', 'emptylabel', 'startlabel', 'endlabel', 'separator', 'leadingzero', 'yearplaceholder', 'monthplaceholder', 'dayplaceholder', 'hourplaceholder', 'minuteplaceholder', 'secondplaceholder', 'periodplaceholder', 'label', 'labelplace', 'endlook', 'endsnamed', 'divider', 'labeltone'] as const;

  /** Makes what the language's words for a date come from before the field wakes, in a turn of its own (0147). Nothing is written. */
  static ahead(drawn: Element): void {
    const around = drawn.closest('[lang]');
    const language = around?.getAttribute('data-ir-locale') || around?.getAttribute('lang') || navigator.language;
    partNames(language);
    layout(language, { holds: 'date', seconds: false, twelve: false }, '');
  }

  declare field: string;
  declare name: string;
  declare value: string;
  declare endvalue: string;

  /** The box, made when something first stands at an end, and the field's own label. */
  #box: FieldBox | undefined;
  #label: HTMLLabelElement | undefined;
  readonly #own = nextId('ir-segments-label');
  #group: HTMLElement | undefined;
  #ends: End[] = [];
  #problem: HTMLElement | undefined;
  #shape: Shape = { holds: 'date', seconds: false, twelve: false };
  #built = '';
  #order: readonly Part[] = [];
  readonly #sends: HTMLInputElement[] = [];
  /** What the page last gave, so what a person typed is kept until it gives something new. */
  #given: readonly (string | null)[] = [];
  #typed = '';
  #told = '';
  #labelled: ((event: Event) => void) | undefined;
  #root: Node | undefined;
  #reset: (() => void) | undefined;
  #form: HTMLFormElement | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    // A press on the field-label goes to the first part, as it does on a field with an input of its own.
    this.#labelled = event => {
      const field = this.getAttribute('field') ?? '';
      if (field !== '' && (event.target as Element).closest?.(`label[for="${CSS.escape(field)}"]`) !== null) this.#focus(0);
    };
    this.#root = rootOf(this);
    this.#root.addEventListener('click', this.#labelled);
    this.#watchForm();
  }

  disconnectedCallback(): void {
    if (this.#labelled !== undefined) this.#root?.removeEventListener('click', this.#labelled);
    this.#form?.removeEventListener('reset', this.#reset as () => void);
    this.#form = null;
  }

  #watchForm(): void {
    const form = this.closest('form');
    if (form === this.#form) return;
    this.#form?.removeEventListener('reset', this.#reset as () => void);
    this.#form = form;
    // Back to what the page gave, as the browser's own fields go back.
    this.#reset ??= () => {
      this.#given = [];
      queueMicrotask(() => this.update());
    };
    form?.addEventListener('reset', this.#reset);
  }

  protected override update(): void {
    const holds = this.choice('holds', ['date', 'time', 'date-time'] as const, 'date') as Holds;
    const two = this.flag('range');
    const locale = this.locale();
    const cycle = this.getAttribute('hourcycle');
    this.#shape = { holds, seconds: this.flag('seconds'), twelve: cycle === '12' || (cycle !== '24' && holds !== 'date' && twelveHours(locale)) };
    const place = labelPlaceOf(this);
    this.paint(`${place === undefined ? 'ir:block' : place === 'above' ? 'ir:flex ir:flex-col ir:gap-ir-2' : 'ir:relative ir:block'} ir:min-w-0 ${this.looks(['tracking'])} ${fieldLook(this)} ${reaches(this.space(['maxwidth']), this.flag('fullwidth'))}`);
    const built = [holds, two, this.#shape.seconds, this.#shape.twelve, locale, this.getAttribute('order') ?? '', this.getAttribute('separator') ?? ''].join(' ');
    if (built !== this.#built) this.#build(built, locale, two);
    const group = this.#group as HTMLElement;
    const given = [this.getAttribute('value'), this.getAttribute('endvalue')];
    this.#ends.forEach((end, index) => {
      // What a person typed is kept: the page's value is written only when the page gives a new one.
      if (this.#given[index] !== given[index]) end.filled = read(given[index], this.#shape);
      this.pass(end.send, 'name', this.getAttribute(index === 0 ? 'name' : 'endname'));
      this.pass(end.send, 'min', this.getAttribute('min'));
      this.pass(end.send, 'max', this.getAttribute('max'));
      end.send.required = this.flag('required');
      end.send.disabled = false;
      end.send.value = valueOf(end.filled, this.#shape);
      this.pass(end.box, 'aria-label', two ? this.getAttribute(index === 0 ? 'startlabel' : 'endlabel') : null);
    });
    this.#given = given;
    this.#told = this.#now();
    group.className = `ir:flex ir:flex-wrap ir:items-center ir:tabular-nums ${FIELD_BASE}`;
    // The parts take the size of the group's words. A step, or a step per screen, takes the place of the body size.
    const sized = this.looks(['size']).split(' ').filter(name => name !== '');
    if (sized.length > 0) {
      group.classList.remove('ir:text-ir-size-body');
      group.classList.add(...sized);
    }
    const field = this.getAttribute('field') ?? '';
    wireControl(group as unknown as HTMLInputElement, field);
    this.#furnish(group, field, place);
    this.#draw();
    if (this.flag('disabled')) queueMicrotask(() => this.#tie());
    else this.#tie();
    this.#watchForm();
  }

  /** Its own label, what stands at the ends of its box, and the words of each end of a range (0192). */
  #furnish(group: HTMLElement, field: string, place: ReturnType<typeof labelPlaceOf>): void {
    const id = field === '' ? this.#own : labelId(field);
    if (place === undefined) {
      this.#label?.remove();
      this.#label = undefined;
    } else {
      this.#label ??= this.querySelector<HTMLLabelElement>(':scope > label') ?? document.createElement('label');
      if (this.firstChild !== this.#label) this.prepend(this.#label);
      this.#label.id = id;
      this.#label.htmlFor = field;
      this.#label.textContent = this.getAttribute('label');
      markRequired(this.#label, this.flag('required'));
    }
    this.pass(group, 'aria-labelledby', place === undefined && field === '' ? null : id);
    this.#ends.forEach((end, index) => {
      const words = this.flag('range') && this.flag('endsnamed') ? (this.getAttribute(index === 0 ? 'startlabel' : 'endlabel') ?? '') : '';
      let shown = end.box.querySelector(':scope > [data-ir-end-name]');
      if (words === '') {
        shown?.remove();
        return;
      }
      if (shown === null) {
        shown = document.createElement('span');
        shown.setAttribute('data-ir-end-name', '');
        // Its end's group already has the words for its name.
        shown.setAttribute('aria-hidden', 'true');
        shown.className = 'ir:text-ir-muted ir:pe-ir-2 ir:text-ir-size-small';
        end.box.prepend(shown);
      }
      this.setText(shown, words);
    });
    const between = group.querySelector<HTMLElement>(':scope > [data-ir-divider]');
    if (between !== null) {
      const arrow = this.getAttribute('divider') === 'arrow';
      if (arrow !== (between.firstElementChild !== null)) between.replaceChildren(arrow ? drawIcon('next') : '–');
    }
    const boxed = held(this, 'start').length + held(this, 'end').length > 0;
    this.watchChildren(() => {
      if (this.querySelector(':scope > [data-ir-slot="start"], :scope > [data-ir-slot="end"]') !== null) this.redraw();
    });
    if (boxed) {
      this.#box ??= new FieldBox(() => {
        this.#focus(0);
        return undefined;
      });
      this.#box.frame(this, [group], '');
      group.className = inBox(group.className);
    } else this.#box?.unframe(this, group);
    this.#lift(this.contains(focusedIn(this)));
  }

  /** A label inside rests in the box while nothing is filled in and no part has the focus, and the parts wait unseen under it. */
  #lift(focused: boolean): void {
    const label = this.#label;
    const place = labelPlaceOf(this);
    if (label === undefined || place === undefined) return this.#group?.removeAttribute('data-ir-resting');
    const lifted = place !== 'inside' || focused || held(this, 'start').length > 0 || this.#ends.some(end => Object.keys(end.filled).length > 0);
    label.className = `${tonedLabel(place === 'above' ? 'ir:font-ir-body ir:text-ir-size-small ir:font-medium ir:text-ir-ink' : floatingLabel(lifted, place === 'within'), this.scaleStep('labeltone', ''))} ${this.looks(['tracking'])}`.trim();
    this.#group?.toggleAttribute('data-ir-resting', !lifted);
  }

  #build(built: string, locale: string, two: boolean): void {
    this.#built = built;
    this.#given = [];
    const group = document.createElement('div');
    group.setAttribute('role', 'group');
    group.dataset['irSegments'] = '';
    // A part is replaced by what is typed, so a caret in it would point at nothing.
    group.style.setProperty('caret-color', 'transparent');
    const made: readonly Piece[] = separated(layout(locale, this.#shape, this.getAttribute('order') ?? ''), SEPARATORS[this.getAttribute('separator') ?? '']);
    this.#order = made.flatMap(one => ('part' in one ? [one.part] : []));
    const names = partNames(locale);
    this.#ends = Array.from({ length: two ? 2 : 1 }, (_, which) => {
      const box = document.createElement('div');
      box.className = 'ir:flex ir:flex-wrap ir:items-center';
      if (two) box.setAttribute('role', 'group');
      const segments = new Map<Part, HTMLElement>();
      for (const piece of made) {
        if ('mark' in piece) {
          const mark = document.createElement('span');
          mark.setAttribute('aria-hidden', 'true');
          mark.className = 'ir:text-ir-muted';
          // Hard spaces: the parts are laid in a row, where a plain space at the edge of a box is not drawn.
          mark.textContent = piece.mark.replaceAll(' ', '\u00a0');
          box.append(mark);
          continue;
        }
        const segment = document.createElement('span');
        segment.setAttribute('role', 'spinbutton');
        segment.setAttribute('aria-label', names.of(FIELD_NAMES[piece.part]) ?? piece.part);
        segment.setAttribute('inputmode', piece.part === 'period' ? 'text' : 'numeric');
        segment.setAttribute('spellcheck', 'false');
        segment.setAttribute('autocorrect', 'off');
        segment.tabIndex = 0;
        segment.dataset['irSeg'] = piece.part;
        segment.dataset['irOf'] = String(which);
        // A part is a target of the brand's tap size, as anything a person presses is (0029).
        segment.className = 'ir:inline-flex ir:items-center ir:justify-center ir:min-w-ir-tap ir:min-h-ir-tap ir:ir-focus-inset ir:rounded-ir-control';
        segments.set(piece.part, segment);
        box.append(segment);
      }
      const send = this.#sent(which);
      send.type = this.#shape.holds === 'date-time' ? 'datetime-local' : this.#shape.holds;
      if (this.#shape.seconds) send.step = '1';
      else send.removeAttribute('step');
      return { filled: {}, box, send, segments };
    });
    const first = this.#ends[0] as End;
    group.append(first.box);
    const second = this.#ends[1];
    if (second !== undefined) {
      const dash = document.createElement('span');
      dash.setAttribute('aria-hidden', 'true');
      dash.setAttribute('data-ir-divider', '');
      dash.className = 'ir:text-ir-muted ir:px-ir-2';
      dash.textContent = '–';
      group.append(dash, second.box);
    }
    group.setAttribute('data-ir-parts', '');
    group.addEventListener('focusin', () => this.#lift(true));
    group.addEventListener('focusout', event => this.#lift(group.contains(event.relatedTarget as Node | null)));
    group.addEventListener('keydown', event => this.#onKey(event));
    group.addEventListener('beforeinput', event => this.#onInput(event as InputEvent));
    // A phone's keyboard may write into a part whatever is prevented, so the part is drawn again from what it holds.
    group.addEventListener('input', event => {
      const at = this.#at(event.target);
      if (at === undefined) return;
      const text = (at.segment.textContent ?? '').replace(at.shown, '');
      for (const letter of text) this.#letter(at.segment, letter);
      this.#draw();
    });
    group.addEventListener('paste', event => this.#onPaste(event));
    group.addEventListener('drop', event => event.preventDefault());
    // A part can be edited only while a person is in it, so a phone shows its keyboard of figures, and no saved or
    // server-drawn page holds an editable element (0170). It is made so before focus arrives, or a phone shows none.
    group.addEventListener('pointerdown', event => this.#edit(event.target));
    group.addEventListener('focusin', event => {
      this.#edit(event.target);
      this.#typed = '';
      const note = group.getAttribute('aria-describedby');
      this.pass(event.target as Element, 'aria-describedby', note);
    });
    group.addEventListener('focusout', event => {
      this.#at(event.target)?.segment.removeAttribute('contenteditable');
      this.#settleDay(event.target);
    });
    // A press beside the parts goes to the first of them.
    group.addEventListener('click', event => {
      if (this.#at(event.target) === undefined) this.#focus(0);
    });
    const problem = document.createElement('span');
    problem.id = nextId('ir-problem');
    problem.setAttribute('role', 'alert');
    problem.className = 'ir:block ir:font-ir-body ir:text-ir-size-small ir:text-ir-danger ir:empty:hidden';
    this.#group = group;
    this.#problem = problem;
    // What the page put at the ends stays. The old box held the old parts, so a new one is made.
    const ends = [...held(this, 'start'), ...held(this, 'end')];
    this.#box = undefined;
    this.replaceChildren(group, ...this.#ends.map(end => end.send), problem, ...ends);
  }

  /** The input an end is sent by. It is made once and kept, whatever its parts become (0053). */
  #sent(which: number): HTMLInputElement {
    const kept = this.#sends[which];
    if (kept !== undefined) return kept;
    const send = document.createElement('input');
    send.type = 'date';
    send.tabIndex = -1;
    send.setAttribute('aria-hidden', 'true');
    send.className = 'ir:sr-only';
    // The browser says what is wrong with it, in its own words, under the field.
    send.addEventListener('invalid', event => {
      event.preventDefault();
      this.#complain(send.validationMessage);
      // Only the first end that is wrong takes focus: its first empty part, or its first where all are filled.
      const wanted = needed(this.#shape);
      const empty = this.#order.find(part => wanted.includes(part) && this.#ends[which]?.filled[part] === undefined);
      if (!this.contains(document.activeElement)) (this.#ends[which]?.segments.get(empty ?? (this.#order[0] as Part)))?.focus();
    });
    this.#sends[which] = send;
    return send;
  }

  /** Every part of both ends, in the order they are read. */
  get #all(): HTMLElement[] {
    return this.#ends.flatMap(end => [...end.segments.values()]);
  }

  #focus(at: number): void {
    this.#all[at]?.focus();
  }

  /** Why the field is off, and what the browser said was wrong, read with the group. */
  #tie(): void {
    const group = this.#group;
    if (group === undefined) return;
    const reason = this.flag('disabled') ? this.querySelector(':scope > [data-ir-reason]')?.id : undefined;
    const said = this.#problem?.id;
    const notes = new Set((group.getAttribute('aria-describedby') ?? '').split(' ').filter(id => id !== '' && id !== said && !id.startsWith('ir-reason')));
    if (reason !== undefined) notes.add(reason);
    if (said !== undefined && (this.#problem?.textContent ?? '') !== '') notes.add(said);
    this.pass(group, 'aria-describedby', [...notes].join(' '));
  }

  /** The group and every part say the value is not valid, so it is heard on the part a person is in (0202). */
  #mark(wrong: boolean): void {
    for (const one of [this.#group, ...this.#all]) {
      if (wrong) one?.setAttribute('aria-invalid', 'true');
      else one?.removeAttribute('aria-invalid');
    }
  }

  #complain(message: string): void {
    this.setText(this.#problem as Node, message);
    if (message !== '') this.#mark(true);
    this.#tie();
  }

  #edit(target: EventTarget | null): void {
    const segment = this.#at(target)?.segment;
    if (segment !== undefined && !this.#fixed) segment.setAttribute('contenteditable', 'true');
  }

  get #fixed(): boolean {
    return this.flag('readonly') || this.flag('disabled');
  }

  #at(target: EventTarget | null): { readonly segment: HTMLElement; readonly part: Part; readonly end: End; readonly shown: string } | undefined {
    const segment = target instanceof Element ? target.closest<HTMLElement>('[data-ir-seg]') : null;
    const end = segment === null ? undefined : this.#ends[Number(segment.dataset['irOf'])];
    if (segment === null || end === undefined) return undefined;
    const part = segment.dataset['irSeg'] as Part;
    return { segment, part, end, shown: this.#words(part, end.filled[part]) };
  }

  /** A part as it reads: the language's own figures, or its own word for before and after noon. */
  #words(part: Part, value: number | undefined): string {
    const locale = this.locale();
    if (part === 'period') {
      const at = new Date(Date.UTC(2000, 0, 1, value === 1 ? 13 : 1));
      return value === undefined ? this.getAttribute('periodplaceholder') || BLANK + BLANK : (new Intl.DateTimeFormat(locale, { hour: 'numeric', hourCycle: 'h12', timeZone: 'UTC' }).formatToParts(at).find(one => one.type === 'dayPeriod')?.value ?? '');
    }
    if (value === undefined) return this.getAttribute(`${part}placeholder`) || BLANK.repeat(part === 'year' ? 4 : 2);
    // Minutes and seconds keep their zero, since 9:5 is no time.
    const bare = this.getAttribute('leadingzero') === 'drop' && (part === 'month' || part === 'day' || part === 'hour');
    return new Intl.NumberFormat(locale, { useGrouping: false, minimumIntegerDigits: part === 'year' ? 4 : bare ? 1 : 2 }).format(value);
  }

  #draw(): void {
    const off = this.flag('disabled');
    this.pass(this.#group as HTMLElement, 'data-ir-off', off ? 'true' : null);
    const fixed = this.flag('readonly');
    const empty = this.getAttribute('emptylabel') ?? '';
    for (const end of this.#ends) {
      for (const [part, segment] of end.segments) {
        const value = end.filled[part];
        const [least, most] = range(part, this.#shape, end.filled);
        const words = this.#words(part, value);
        this.setText(segment, words);
        this.pass(segment, 'aria-valuemin', String(least));
        this.pass(segment, 'aria-valuemax', String(most));
        this.pass(segment, 'aria-valuenow', value === undefined ? null : String(value));
        // A month is heard with its name, and the part of the day with its word.
        const spoken = value === undefined ? empty : part === 'month' ? `${words}, ${new Intl.DateTimeFormat(this.locale(), { month: 'long', calendar: 'gregory', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, value - 1, 1)))}` : words;
        this.pass(segment, 'aria-valuetext', spoken);
        segment.classList.toggle('ir:text-ir-muted', value === undefined);
        this.pass(segment, 'data-ir-disabled', off ? 'true' : null);
        this.pass(segment, 'aria-readonly', fixed ? 'true' : null);
        this.pass(segment, 'aria-disabled', off ? 'true' : null);
        this.pass(segment, 'aria-required', this.flag('required') ? 'true' : null);
        if (off || fixed) segment.removeAttribute('contenteditable');
      }
    }
  }

  /** What the field holds now, to say a change once. */
  #now(): string {
    return this.#ends.map(end => valueOf(end.filled, this.#shape)).join(' ');
  }

  #changed(): void {
    this.#draw();
    for (const end of this.#ends) end.send.value = valueOf(end.filled, this.#shape);
    this.#lift(this.contains(focusedIn(this)));
    const now = this.#now();
    if (now === this.#told) return;
    this.#told = now;
    if ((this.#problem?.textContent ?? '') !== '') {
      this.setText(this.#problem as Node, '');
      this.#mark(false);
      this.#tie();
    }
    this.raise('change', { value: valueOf(this.#ends[0]?.filled ?? {}, this.#shape), end: this.#ends[1] === undefined ? '' : valueOf(this.#ends[1].filled, this.#shape) });
  }

  #step(at: { readonly part: Part; readonly end: End }, by: number): void {
    const { part, end } = at;
    const [least, most] = range(part, this.#shape, end.filled);
    const now = end.filled[part];
    let next: number;
    if (now === undefined) next = part === 'year' ? new Date().getFullYear() : by > 0 ? least : most;
    else {
      // Minutes move on the field's step, from wherever they were typed.
      const step = part === 'minute' && Math.abs(by) === 1 ? Math.max(1, Number(this.getAttribute('step')) || 1) : 1;
      const moved = step === 1 ? now + by : (by > 0 ? Math.floor(now / step) + 1 : Math.ceil(now / step) - 1) * step;
      next = ((((moved - least) % (most - least + 1)) + (most - least + 1)) % (most - least + 1)) + least;
    }
    end.filled[part] = next;
    this.#typed = '';
    this.#changed();
  }

  /** One character typed into a part: a figure, a mark that moves on, or the first letter of before or after noon. */
  #letter(segment: HTMLElement, letter: string): void {
    const at = this.#at(segment);
    if (at === undefined || this.#fixed) return;
    const { part, end } = at;
    const place = this.#all.indexOf(segment);
    if (part === 'period') {
      const found = [0, 1].find(one => this.#words('period', one).toLocaleLowerCase(this.locale()).startsWith(letter.toLocaleLowerCase(this.locale())));
      // Both may start alike, so a and p are understood everywhere.
      const next = found ?? (/^a$/i.test(letter) ? 0 : /^p$/i.test(letter) ? 1 : undefined);
      if (next === undefined) return;
      end.filled.period = next;
      this.#changed();
      this.#focus(place + 1);
      return;
    }
    const figure = this.#figure(letter);
    if (figure === undefined) {
      if (/^[\s/.,:-]$/.test(letter) && this.#typed !== '') this.#focus(place + 1);
      return;
    }
    const [, most] = range(part, this.#shape, part === 'day' ? {} : end.filled);
    const width = part === 'year' ? 4 : 2;
    let typed = this.#typed + figure;
    if (Number(typed) > most) typed = String(figure);
    this.#typed = typed;
    const number = Number(typed);
    const [least] = range(part, this.#shape, end.filled);
    if (number >= least) end.filled[part] = number;
    else delete end.filled[part];
    // Nothing more could be typed: the next part takes what comes next.
    const full = typed.length >= width || (part !== 'year' && number * 10 > most);
    this.#changed();
    if (full) {
      this.#typed = '';
      if (place + 1 < this.#all.length) this.#focus(place + 1);
      else this.#settleDay(segment);
    }
  }

  /** A figure typed in the standard digits or in the language's own. */
  #figure(letter: string): number | undefined {
    if (/^[0-9]$/.test(letter)) return Number(letter);
    const digits = new Intl.NumberFormat(this.locale(), { useGrouping: false });
    const found = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].find(one => digits.format(one) === letter);
    return found;
  }

  /** Once a part is left, a year typed short is filled out, and a day past the end of its month becomes the last. */
  #settleDay(target: EventTarget | null): void {
    const at = this.#at(target);
    if (at === undefined || this.#fixed) return;
    const { filled } = at.end;
    if (at.part === 'year' && filled.year !== undefined && filled.year < 100) filled.year += 2000;
    // A year not yet typed leaves a leap day as it is.
    if (filled.day !== undefined && (filled.year ?? 1000) >= 1000) filled.day = Math.min(filled.day, range('day', this.#shape, filled)[1]);
    this.#changed();
  }

  #onKey(event: KeyboardEvent): void {
    const at = this.#at(event.target);
    if (at === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    const { segment, part, end } = at;
    const place = this.#all.indexOf(segment);
    const forward = getComputedStyle(this).direction === 'rtl' ? -1 : 1;
    const moves: Readonly<Record<string, () => void>> = {
      ArrowLeft: () => this.#focus(place - forward),
      ArrowRight: () => this.#focus(place + forward),
    };
    const changes: Readonly<Record<string, () => void>> = {
      ArrowUp: () => this.#step(at, 1),
      ArrowDown: () => this.#step(at, -1),
      PageUp: () => this.#step(at, BIG[part]),
      PageDown: () => this.#step(at, -BIG[part]),
      Home: () => {
        end.filled[part] = range(part, this.#shape, end.filled)[0];
        this.#changed();
      },
      End: () => {
        end.filled[part] = range(part, this.#shape, end.filled)[1];
        this.#changed();
      },
      Backspace: () => this.#clear(segment),
      Delete: () => this.#clear(segment),
    };
    const move = moves[event.key];
    const change = changes[event.key];
    if (move !== undefined || change !== undefined) {
      event.preventDefault();
      if (move !== undefined) move();
      else if (!this.#fixed) change?.();
      return;
    }
    // Enter sends the form, as it does from a field of the browser's own.
    if (event.key === 'Enter') {
      event.preventDefault();
      this.#settleDay(segment);
      this.closest('form')?.requestSubmit();
      return;
    }
    if (event.key.length === 1) {
      event.preventDefault();
      this.#letter(segment, event.key);
    }
  }

  #clear(segment: HTMLElement): void {
    const at = this.#at(segment);
    if (at === undefined) return;
    this.#typed = '';
    // Emptying an empty part goes back to the one before, as deleting in a line of words does.
    if (at.end.filled[at.part] === undefined) return this.#focus(Math.max(0, this.#all.indexOf(segment) - 1));
    delete at.end.filled[at.part];
    this.#changed();
  }

  #onInput(event: InputEvent): void {
    const at = this.#at(event.target);
    if (at === undefined || !event.cancelable) return;
    event.preventDefault();
    if (this.#fixed) return;
    if (event.inputType.startsWith('delete')) return this.#clear(at.segment);
    let segment: HTMLElement | undefined = at.segment;
    for (const letter of event.data ?? '') {
      if (segment === undefined) break;
      this.#letter(segment, letter);
      segment = this.#at(rootOf(this).activeElement)?.segment ?? segment;
    }
  }

  #onPaste(event: ClipboardEvent): void {
    const at = this.#at(event.target);
    if (at === undefined) return;
    event.preventDefault();
    if (this.#fixed) return;
    const filled = pasted(event.clipboardData?.getData('text/plain') ?? '', this.#order, this.#shape);
    if (filled === undefined) return;
    at.end.filled = { ...at.end.filled, ...filled };
    this.#changed();
  }
}

reflect(IrSegmentField);
