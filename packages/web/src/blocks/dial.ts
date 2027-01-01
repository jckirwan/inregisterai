import { IrBlock, reflect } from './base.ts';
import { labelId, wireControl } from './field.ts';

/** A dial's numbers: the least, the greatest, the step, and whether it goes round. */
export interface Turn {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly wrap: boolean;
}

/** How many values one turn holds: one step more than from the least to the greatest where it goes round. */
const span = ({ min, max, step, wrap }: Turn): number => Math.max(step, max - min + (wrap ? step : 0));

/** A value on a step, held between the least and the greatest, or brought round where the dial goes round. */
export function settle(value: number, turn: Turn): number {
  const { min, max, step, wrap } = turn;
  const whole = span(turn);
  const inside = wrap ? min + ((((value - min) % whole) + whole) % whole) : Math.min(max, Math.max(min, value));
  const snapped = min + Math.round((inside - min) / step) * step;
  const held = snapped > max ? (wrap ? min : max) : snapped;
  // A step such as 0.1 leaves dust that would be written out.
  return Number(held.toFixed(6));
}

/**
 * Where a value stands, as a share of a turn from the top, clockwise. A dial that goes round stands a value at its own place,
 * so 3 of a clock of 1 to 12 is a quarter of the way, and 0 minutes is at the top.
 */
export function share(value: number, turn: Turn): number {
  const whole = span(turn);
  if (!turn.wrap) return (value - turn.min) / whole;
  return (((value % whole) + whole) % whole) / whole;
}

/** The value at a share of a turn from the top. */
export function valueAt(part: number, turn: Turn): number {
  const whole = span(turn);
  if (!turn.wrap) return settle(turn.min + part * whole, turn);
  const raw = part * whole;
  return settle(turn.min + ((((raw - turn.min) % whole) + whole) % whole), turn);
}

/** To four places: the last digits of a sine are not the same on every machine, and a server's page is compared with a browser's. */
const four = (value: number): string => String(Math.round(value * 10_000) / 10_000 + 0);

/** Places a part on the circle, this share of a turn from the top. The stylesheet says how far out it stands. */
export function place(part: HTMLElement, at: number): void {
  const angle = at * 2 * Math.PI;
  part.style.setProperty('--ir-x', four(Math.sin(angle)));
  part.style.setProperty('--ir-y', four(-Math.cos(angle)));
}

/**
 * `ir-dial`: a value picked round a circle (0202). Props: `field`, `name`, `value`, `min`, `max`, `step`, `bigstep`, `wrap`,
 * `look`, `every`, `showvalue`, `disabled`, `readonly`, `width`. Text slots: `label`, `reason`. Events: `change` with `{ value }`, and `done` with
 * `{ value }` when a press or drag on the face is let go, or Enter or Space is pressed on a clock face.
 *
 * Its one control is the browser's own range input, drawn round: it says the value, takes the focus and sends it with a form.
 * The arrow keys move by a step, Page Up and Page Down by more, Home and End to the ends. A press on the face sets the value
 * where it lands, so nothing needs a drag, and the thumb can be dragged round. A circle is read clockwise in every language,
 * so right and up are more.
 */
export class IrDial extends IrBlock {
  static readonly observedAttributes = ['field', 'name', 'value', 'min', 'max', 'step', 'bigstep', 'wrap', 'look', 'every', 'showvalue', 'disabled', 'readonly', 'reason', 'width', 'label', 'marks', 'valuewords'] as const;

  declare field: string;
  declare name: string;
  declare value: string;
  declare marks: unknown;

  #ring: HTMLElement | undefined;
  #hand: HTMLElement | undefined;
  #thumb: HTMLElement | undefined;
  #numbers: HTMLElement | undefined;
  #middle: HTMLElement | undefined;
  #input: HTMLInputElement | undefined;
  /** What the page last gave, so what a person picked is kept until it gives something new. */
  #given: string | null | undefined;
  #value = 0;
  #numbered = '';

  get #turn(): Turn {
    const look = this.#look;
    const read = (name: string, fallback: number): number => {
      const given = this.getAttribute(name);
      const number = given === null || given === '' ? Number.NaN : Number(given);
      return Number.isFinite(number) ? number : fallback;
    };
    const min = read('min', 0);
    const step = Math.abs(read('step', 1)) || 1;
    const wrap = look === 'clock' || this.flag('wrap');
    return { min, max: Math.max(min, read('max', 100)), step, wrap };
  }

  get #look(): 'ring' | 'clock' {
    return this.choice('look', ['ring', 'clock'] as const, 'ring');
  }

  get #fixed(): boolean {
    return this.flag('readonly') || this.flag('disabled');
  }

  protected override update(): void {
    this.paint(`ir:block ir:min-w-0 ${this.looks(['width'])}`.trim());
    if (this.#ring === undefined) this.#build();
    const face = this.#ring as HTMLElement;
    const input = this.#input as HTMLInputElement;
    const turn = this.#turn;
    const given = this.getAttribute('value');
    if (given !== this.#given) {
      this.#given = given;
      this.#value = settle(given === null || given === '' ? turn.min : Number(given) || 0, turn);
    } else this.#value = settle(this.#value, turn);
    face.dataset['irDial'] = this.#look;
    const field = this.getAttribute('field') ?? '';
    wireControl(input, field);
    // Named by its own words, and by the field's label where one is written for it.
    this.pass(input, 'aria-label', this.getAttribute('label'));
    const labelled = field !== '' && this.ownerDocument.getElementById(labelId(field)) !== null;
    this.pass(input, 'aria-labelledby', labelled ? labelId(field) : null);
    this.pass(input, 'min', String(turn.min));
    this.pass(input, 'max', String(turn.max));
    this.pass(input, 'step', String(turn.step));
    this.#number(turn);
    this.#draw(turn);
    if (this.flag('disabled')) queueMicrotask(() => this.#tie());
    else this.#tie();
  }

  /** Why the dial is off, read with it. */
  #tie(): void {
    const face = this.#input;
    if (face === undefined) return;
    const reason = this.flag('disabled') ? this.querySelector(':scope > [data-ir-reason]')?.id : undefined;
    const notes = (face.getAttribute('aria-describedby') ?? '').split(' ').filter(id => id !== '' && !id.startsWith('ir-reason'));
    if (reason !== undefined) notes.push(reason);
    this.pass(face, 'aria-describedby', notes.length > 0 ? notes.join(' ') : null);
  }

  #build(): void {
    const face = document.createElement('div');
    face.className = 'ir:ir-dial ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink ir:tabular-nums';
    const part = (name: string): HTMLSpanElement => {
      const made = document.createElement('span');
      made.setAttribute('aria-hidden', 'true');
      made.dataset[name] = '';
      return made;
    };
    this.#numbers = part('irNumbers');
    this.#hand = part('irHand');
    this.#thumb = part('irThumb');
    this.#middle = part('irMiddle');
    const input = document.createElement('input');
    input.type = 'range';
    // Seen by a screen reader and reached by Tab; the face draws it and takes the pointer.
    input.className = 'ir:sr-only';
    input.addEventListener('keydown', event => this.#onKey(event));
    // A screen reader can move the range itself.
    for (const type of ['input', 'change']) {
      input.addEventListener(type, event => {
        event.stopPropagation();
        if (this.#fixed) this.#draw(this.#turn);
        else this.#set(input.valueAsNumber);
      });
    }
    face.append(this.#numbers, this.#hand, this.#middle, this.#thumb, input);
    face.addEventListener('pointerdown', event => {
      if (event.button !== 0 || this.#fixed) return;
      event.preventDefault();
      input.focus();
      face.setPointerCapture?.(event.pointerId);
      this.#point(event, false);
    });
    face.addEventListener('pointermove', event => {
      if (face.hasPointerCapture?.(event.pointerId) === true && !this.#fixed) this.#point(event, true);
    });
    // Let go after a press or a drag on the face: the person has finished, so a page may move on (0250).
    face.addEventListener('pointerup', event => {
      if (face.hasPointerCapture?.(event.pointerId) === true && !this.#fixed) this.raise('done', { value: this.#value });
    });
    this.#ring = face;
    this.#input = input;
    this.replaceChildren(face);
    // Back to what the page gave, as the browser's own fields go back.
    this.closest('form')?.addEventListener('reset', () => {
      this.#given = undefined;
      queueMicrotask(() => this.update());
    });
  }

  /** The numbers round a clock face, made again only when they differ. */
  #number(turn: Turn): void {
    // Words at their own values, inside the ring, where the page names them (`marks`).
    const marks = this.#marked();
    if (marks.length > 0) {
      const named = JSON.stringify([marks, turn.min, turn.max, this.locale()]);
      if (named === this.#numbered) return;
      this.#numbered = named;
      const into = this.#numbers as HTMLElement;
      into.dataset['irMarks'] = '';
      into.replaceChildren(...marks.map(mark => {
        const one = document.createElement('span');
        one.textContent = mark.label ?? this.#written(mark.value);
        place(one, share(mark.value, turn));
        return one;
      }));
      return;
    }
    delete (this.#numbers as HTMLElement).dataset['irMarks'];
    const holder = this.#numbers as HTMLElement;
    const every = this.#look === 'clock' ? Math.max(turn.step, Number(this.getAttribute('every')) || Math.max(turn.step, Math.round(span(turn) / 12))) : 0;
    const wanted = every === 0 ? '' : `${turn.min} ${turn.max} ${every} ${this.locale()}`;
    if (wanted === this.#numbered) return;
    this.#numbered = wanted;
    holder.replaceChildren();
    if (every === 0) return;
    for (let value = turn.min; value <= turn.max; value += every) {
      const number = document.createElement('span');
      number.textContent = this.#written(value);
      place(number, share(value, turn));
      holder.append(number);
    }
  }

  #written(value: number): string {
    return new Intl.NumberFormat(this.locale()).format(value);
  }

  /** The marks, as a list or as JSON in the attribute. A clock face has its numbers, so it takes none. */
  #marked(): readonly { readonly value: number; readonly label?: string }[] {
    let given = this.marks;
    if (typeof given === 'string') {
      try {
        given = given.trim() === '' ? [] : (JSON.parse(given) as unknown);
      } catch {
        given = [];
      }
    }
    if (this.#look === 'clock' || !Array.isArray(given)) return [];
    return given.filter((one): one is { value: number; label?: string } => typeof (one as { value?: unknown } | null)?.value === 'number');
  }

  #draw(turn: Turn): void {
    const face = this.#ring as HTMLElement;
    const off = this.flag('disabled');
    const value = this.#value;
    const words = this.#written(value);
    // The number written into the page's own words for it, such as a unit (`valuewords`), and a mark's words when it stands on one.
    const phrase = this.getAttribute('valuewords') ?? '';
    const said = phrase.includes('{value}') ? phrase.replaceAll('{value}', words) : words;
    const on = this.#marked().find(mark => mark.value === value)?.label;
    const input = this.#input as HTMLInputElement;
    this.pass(input, 'aria-valuetext', on === undefined || on === '' ? said : `${said}, ${on}`);
    this.pass(input, 'aria-disabled', off ? 'true' : null);
    this.pass(input, 'aria-readonly', this.flag('readonly') ? 'true' : null);
    this.pass(face, 'data-ir-off', off ? 'true' : null);
    const at = share(value, turn);
    (this.#hand as HTMLElement).style.transform = `rotate(${at}turn)`;
    place(this.#thumb as HTMLElement, at);
    // On a clock face the thumb is filled and says the chosen number, also one between the written numbers.
    this.setText(this.#thumb as Node, this.#look === 'clock' ? words : '');
    this.setText(this.#middle as Node, this.flag('showvalue') ? said : '');
    input.value = String(value);
    // As a native control that is off, it sends nothing, and it stays in the Tab order.
    this.pass(input, 'name', off ? null : this.getAttribute('name'));
  }

  #set(value: number): void {
    const turn = this.#turn;
    const next = settle(value, turn);
    if (next === this.#value) return;
    this.#value = next;
    this.#draw(turn);
    this.raise('change', { value: next });
  }

  #point(event: PointerEvent, dragging: boolean): void {
    const box = (this.#ring as HTMLElement).getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    const turn = this.#turn;
    const next = valueAt((Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1, turn);
    // A dial that does not go round stops at its ends, and a drag across the top does not jump to the other one.
    if (dragging && !turn.wrap && Math.abs(next - this.#value) > (turn.max - turn.min) / 2) return this.#set(this.#value > next ? turn.max : turn.min);
    this.#set(next);
  }

  #onKey(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const turn = this.#turn;
    const big = Number(this.getAttribute('bigstep')) || Math.max(turn.step, Math.round(span(turn) / 10 / turn.step) * turn.step);
    const moves: Readonly<Record<string, number>> = {
      ArrowRight: this.#value + turn.step,
      ArrowUp: this.#value + turn.step,
      ArrowLeft: this.#value - turn.step,
      ArrowDown: this.#value - turn.step,
      PageUp: this.#value + big,
      PageDown: this.#value - big,
      Home: turn.min,
      End: turn.max,
    };
    // On a clock face, Enter or Space says the value is the one wanted, as a press does. A key that only moves says nothing.
    if (turn.wrap && this.#look === 'clock' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      if (!this.#fixed && !event.repeat) this.raise('done', { value: this.#value });
      return;
    }
    const to = moves[event.key];
    if (to === undefined) return;
    event.preventDefault();
    if (!this.#fixed) this.#set(to);
  }
}

reflect(IrDial);
