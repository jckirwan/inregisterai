import { IrBlock, reflect } from './base.ts';
import { addDays, addMonths, dayNumber, firstRefused, firstWeekday, fullDay, held, monthAndYear, monthOf, readDay, readMonth, readUnavailable, today, weekdayOf, weekdays, type Unavailable } from './dates.ts';

const ROWS = 6;
const DAYS = 7;

/**
 * `ir-day-grid`: the days of one month, to pick one day or a first and a last (0086). Props: `month`, `pick`, `start`, `end`,
 * `min`, `max`, `unavailable`, `tap`. Text slots: `startprompt`, `endprompt`. Events: `change` with `{ start, end }`, and `month`
 * with `{ month, previous, next }`.
 *
 * It is the date grid of the ARIA Authoring Practices: a real `<table>` that says it is a grid, named by its month, and one
 * stop for the Tab key. The arrow keys move by a day and a week, Home and End to the ends of the week, Page Up and Page Down
 * by a month, with Shift by a year, and Enter or Space picks. It draws no button: the page moves it with `month`, so the
 * buttons beside it are the page's own blocks (0068). It says which month it shows, and which come before and after within the
 * least and greatest dates, so those buttons need no sums.
 *
 * With `pick: range` the first press is one end and the second the other, in either order, and `change` is raised once, with
 * both. A range never passes over an unavailable day: the press goes to that day instead, which says why.
 *
 * The cells are made once and written again, so focus and a pointer stay where they are as the month changes.
 */
export class IrDayGrid extends IrBlock {
  static readonly observedAttributes = ['month', 'pick', 'start', 'end', 'min', 'max', 'unavailable', 'tap', 'startprompt', 'endprompt'] as const;

  /**
   * Words the days a server drew in a calendar before it wakes, in a turn of its own (0147). Nothing is written: they are kept with every
   * other day's words, and a language guessed wrong costs only the time.
   */
  static ahead(drawn: Element): void {
    const around = drawn.closest('[lang]');
    const language = around?.getAttribute('data-ir-locale') || around?.getAttribute('lang') || navigator.language;
    weekdays(language);
    for (const cell of drawn.querySelectorAll('td[data-ir-day]')) {
      const day = readDay(cell.getAttribute('data-ir-day'));
      if (day === '') continue;
      if (cell.previousElementSibling === null) monthAndYear(language, monthOf(day));
      fullDay(language, day);
      dayNumber(language, day);
    }
  }

  declare month: string;
  declare pick: string;
  declare start: string;
  declare end: string;
  declare min: string;
  declare max: string;

  #unavailable: unknown;
  #table: HTMLTableElement | undefined;
  #cells: readonly HTMLTableCellElement[] = [];
  #heads: readonly HTMLTableCellElement[] = [];
  #prompt: HTMLElement | undefined;
  #why: HTMLElement | undefined;

  /** What the page last gave, so a pick is kept until the page gives something new. */
  #given: { readonly start: string; readonly end: string; readonly month: string } | undefined;
  #first = '';
  #last = '';
  /** The end of a range picked so far, while the other is waited for. */
  #anchor = '';
  /** The day that holds the grid's one stop for the Tab key. Its month is the month shown. */
  #day = '';
  /** The day under a pointer while a range waits for its other end. */
  #over = '';
  #told = '';

  /** The days that cannot be picked, as a list, or as JSON in the attribute. */
  get unavailable(): unknown {
    if (this.#unavailable !== undefined) return this.#unavailable;
    const raw = this.getAttribute('unavailable');
    if (raw === null || raw.trim() === '') return undefined;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      console.warn('InRegisterAi: the unavailable attribute of day-grid is not JSON. Every day can be picked.');
      return undefined;
    }
  }

  set unavailable(next: unknown) {
    this.#unavailable = next;
    if (this.isConnected) this.update();
  }

  get #range(): boolean {
    return this.choice('pick', ['one', 'range'] as const, 'one') === 'range';
  }

  get #least(): string {
    return readDay(this.getAttribute('min'));
  }

  get #greatest(): string {
    return readDay(this.getAttribute('max'));
  }

  #hold(day: string): string {
    return held(day, this.#least, this.#greatest);
  }

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    this.#make();
    const now = { start: readDay(this.getAttribute('start')), end: readDay(this.getAttribute('end')), month: readMonth(this.getAttribute('month')) };
    const before = this.#given;
    this.#given = now;
    if (before === undefined || before.start !== now.start || before.end !== now.end) {
      const moved = now.start !== this.#first;
      this.#first = now.start;
      this.#last = this.#range && now.end >= now.start ? now.end : '';
      this.#anchor = '';
      if (before === undefined || moved) this.#day = this.#first;
    }
    if (this.#day === '') this.#day = today();
    // The month moves the stop with it, to the same date of that month.
    if (now.month !== '' && now.month !== before?.month && now.month !== monthOf(this.#day)) {
      const day = addMonths(`${now.month}-01`, 0);
      this.#day = addDays(day, Math.min(Number(this.#day.slice(8)), Number(addDays(addMonths(day, 1), -1).slice(8))) - 1);
    }
    this.#day = this.#hold(this.#day);
    this.#draw();
    // Put on the page once it is written, so the browser hears of one new table and not of each cell's every name.
    if (this.#table?.parentElement !== this) this.replaceChildren(this.#table as HTMLElement, this.#prompt as HTMLElement, this.#why as HTMLElement);
  }

  #make(): void {
    if (this.#table !== undefined) return;
    const table = document.createElement('table');
    table.className = 'ir:ir-days ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink';
    table.setAttribute('role', 'grid');
    const row = (): HTMLTableRowElement => document.createElement('tr');
    const head = document.createElement('thead');
    const names = row();
    this.#heads = Array.from({ length: DAYS }, () => {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.className = 'ir:text-ir-size-small ir:text-ir-muted';
      return cell;
    });
    names.append(...this.#heads);
    head.append(names);
    const body = document.createElement('tbody');
    const cells: HTMLTableCellElement[] = [];
    for (let week = 0; week < ROWS; week += 1) {
      const line = row();
      for (let index = 0; index < DAYS; index += 1) {
        const cell = document.createElement('td');
        cell.setAttribute('role', 'gridcell');
        cell.className = 'ir:ir-focus-inset';
        cells.push(cell);
        line.append(cell);
      }
      body.append(line);
    }
    this.#cells = cells;
    table.append(head, body);
    table.addEventListener('keydown', event => this.#onKey(event));
    table.addEventListener('click', event => {
      const day = this.#dayAt(event.target);
      if (day !== '') this.#press(day);
    });
    table.addEventListener('pointerover', event => {
      const day = this.#anchor === '' ? '' : this.#dayAt(event.target);
      if (day === this.#over) return;
      this.#over = day;
      this.#draw();
    });
    table.addEventListener('pointerleave', () => {
      if (this.#over === '') return;
      this.#over = '';
      this.#draw();
    });
    const prompt = document.createElement('div');
    // Said when it changes, so a person who cannot see the grid knows the first day was taken and the last is wanted.
    prompt.setAttribute('role', 'status');
    const why = document.createElement('div');
    for (const line of [prompt, why]) line.className = 'ir:pt-ir-1 ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted ir:empty:hidden';
    this.#table = table;
    this.#prompt = prompt;
    this.#why = why;
  }

  /** The day a press or a key fell on, or nothing for a head, an empty cell or a day out of reach. */
  #dayAt(target: EventTarget | null): string {
    const cell = target instanceof Element ? target.closest('td') : null;
    return cell !== null && cell.hasAttribute('tabindex') ? (cell.dataset['irDay'] ?? '') : '';
  }

  #refused(): readonly Unavailable[] {
    return readUnavailable(this.unavailable);
  }

  #draw(): void {
    const table = this.#table;
    if (table === undefined) return;
    const language = this.locale();
    const month = monthOf(this.#day);
    const refused = this.#refused();
    const now = today();
    const pass = (element: Element, name: string, value: string | undefined): void => this.pass(element, name, value);
    pass(table, 'aria-label', monthAndYear(language, month));
    pass(table, 'aria-multiselectable', this.#range ? 'true' : undefined);
    weekdays(language).forEach(({ short, long }, index) => {
      const head = this.#heads[index];
      if (head === undefined) return;
      pass(head, 'abbr', long);
      pass(head, 'aria-label', long);
      this.setText(head, short);
    });
    // While the other end is waited for, the range is drawn as far as the pointer, or else the stop, so it is seen before it is picked.
    const reach = this.#anchor === '' ? '' : this.#over || this.#day;
    const [first, last] = this.#anchor === '' ? [this.#first, this.#last || this.#first] : [this.#anchor, reach].sort() as [string, string];
    const start = `${month}-01`;
    const skipped = (weekdayOf(start) - firstWeekday(language) + DAYS) % DAYS;
    this.#cells.forEach((cell, index) => {
      const day = addDays(start, index - skipped);
      const inside = monthOf(day) === month;
      if (index % DAYS === 0) {
        // A row with no day of the month keeps its height, so the grid is as tall in every month, and is not read out.
        const empty = !inside && index > skipped;
        pass(cell.parentElement as Element, 'aria-hidden', empty ? 'true' : undefined);
      }
      if (!inside) {
        for (const name of ['data-ir-day', 'data-ir-pick', 'data-ir-off', 'aria-label', 'aria-selected', 'aria-current', 'aria-disabled', 'tabindex']) pass(cell, name, undefined);
        this.setText(cell, '');
        return;
      }
      const reach = this.#hold(day) === day;
      const why = reach ? firstRefused(day, day, refused)?.reason : undefined;
      const picked = first !== '' && day >= first && day <= last;
      const chosen = this.#anchor === '' ? picked : day === this.#anchor;
      pass(cell, 'data-ir-day', day);
      pass(cell, 'data-ir-pick', !picked ? undefined : first === last ? 'only' : day === first ? 'first' : day === last ? 'last' : 'between');
      pass(cell, 'data-ir-off', !reach ? 'outside' : why === undefined ? undefined : 'refused');
      pass(cell, 'aria-label', why === undefined ? fullDay(language, day) : `${fullDay(language, day)}, ${why}`);
      pass(cell, 'aria-selected', String(chosen));
      pass(cell, 'aria-current', day === now ? 'date' : undefined);
      pass(cell, 'aria-disabled', reach && why === undefined ? undefined : 'true');
      // A day out of reach is never the stop, so nothing has to say why. A refused day is, and says it.
      pass(cell, 'tabindex', !reach ? undefined : day === this.#day ? '0' : '-1');
      this.setText(cell, dayNumber(language, day));
    });
    this.setText(this.#prompt as Node, !this.#range ? '' : (this.getAttribute(this.#anchor === '' ? 'startprompt' : 'endprompt') ?? ''));
    this.setText(this.#why as Node, firstRefused(this.#day, this.#day, refused)?.reason ?? '');
    this.#tell(month);
  }

  /** Says which month is shown, and the ones either side that hold a day in reach, once it is on the page and each time it changes. */
  #tell(month: string): void {
    const before = addDays(`${month}-01`, -1);
    const after = addMonths(`${month}-01`, 1);
    const detail = { month, previous: this.#hold(before) === before ? monthOf(before) : '', next: this.#hold(after) === after ? monthOf(after) : '' };
    const said = Object.values(detail).join(' ');
    if (said === this.#told) return;
    this.#told = said;
    // After the page has finished drawing, so what hears it may draw the page again.
    queueMicrotask(() => {
      if (this.isConnected && this.#told === said) this.raise('month', detail);
      else if (this.#told === said) this.#told = '';
    });
  }

  #move(to: string): void {
    this.#day = this.#hold(to);
    this.#over = '';
    this.#draw();
    this.#cells.find(cell => cell.dataset['irDay'] === this.#day)?.focus();
  }

  #onKey(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const day = this.#dayAt(event.target);
    if (day === '') return;
    const forward = getComputedStyle(this).direction === 'rtl' ? -1 : 1;
    const inWeek = (weekdayOf(day) - firstWeekday(this.locale()) + DAYS) % DAYS;
    const months = event.shiftKey ? 12 : 1;
    const moves: Readonly<Record<string, () => string>> = {
      ArrowRight: () => addDays(day, forward),
      ArrowLeft: () => addDays(day, -forward),
      ArrowDown: () => addDays(day, DAYS),
      ArrowUp: () => addDays(day, -DAYS),
      Home: () => addDays(day, -inWeek),
      End: () => addDays(day, DAYS - 1 - inWeek),
      PageDown: () => addMonths(day, months),
      PageUp: () => addMonths(day, -months),
    };
    const to = moves[event.key];
    if (to !== undefined) {
      event.preventDefault();
      this.#move(to());
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      // A key held down picks once, or it would take the first day and the last at one press.
      if (!event.repeat) this.#press(day);
    }
  }

  #press(day: string): void {
    const refused = this.#refused();
    if (firstRefused(day, day, refused) !== undefined) return this.#move(day);
    if (!this.#range) {
      this.#first = day;
      this.#move(day);
      this.raise('change', { start: day, end: '' });
      return;
    }
    if (this.#anchor === '') {
      this.#anchor = day;
      return this.#move(day);
    }
    const [first, last] = [this.#anchor, day].sort() as [string, string];
    if (firstRefused(first, last, refused) !== undefined) {
      // The one in the way that is nearest the end already picked, so the reason is the first one met.
      const inWay = day > this.#anchor ? firstRefused(first, last, refused)?.day : this.#nearestBefore(this.#anchor, first, refused);
      return this.#move(inWay ?? day);
    }
    this.#first = first;
    this.#last = last;
    this.#anchor = '';
    this.#move(day);
    this.raise('change', { start: first, end: last });
  }

  /** The last refused day before `from`, down to `least`. */
  #nearestBefore(from: string, least: string, refused: readonly Unavailable[]): string {
    return refused.reduce((found, one) => {
      const end = one.to ?? one.date;
      return end < from && end >= least && end > found ? end : found;
    }, '');
  }
}

reflect(IrDayGrid);
