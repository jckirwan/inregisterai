import { IrBlock, reflect } from './base.ts';
import { addDays, addMonths, dayNumber, firstRefused, firstWeekday, fullDay, held, isoWeek, monthAndYear, monthOf, readDay, readMonth, readUnavailable, today, weekdayOf, weekdays, weekendDays, type Unavailable } from './dates.ts';

const ROWS = 6;
const DAYS = 7;

/** The days a week may start on, by name, from 0 for Sunday. */
const STARTS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

/** One month's table, made once: its heads, its cells a week at a time, and the week numbers where they are asked for. */
interface Month {
  readonly table: HTMLTableElement;
  readonly caption: HTMLTableCaptionElement | undefined;
  readonly corner: HTMLTableCellElement | undefined;
  readonly heads: readonly HTMLTableCellElement[];
  readonly cells: readonly HTMLTableCellElement[];
  readonly weeks: readonly HTMLTableCellElement[];
}

/**
 * `ir-day-grid`: the days of a month, to pick one day, a first and a last, or several (0086, 0179). Props: `month`, `pick`,
 * `start`, `end`, `days`, `min`, `max`, `unavailable`, `tap`, `firstday`, `weekdaynames`, `outside`, `weekends`, `weeknumbers`,
 * `months`, `disabled`, `readonly`. Text slots: `startprompt`, `endprompt`, `weekheading`, `reason`. Events: `change` with
 * `{ start, end }`, or `{ days }` with several, and `month` with `{ month, previous, next, year, monthofyear }`.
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
  static readonly observedAttributes = ['month', 'pick', 'start', 'end', 'days', 'min', 'max', 'unavailable', 'tap', 'firstday', 'weekdaynames', 'outside', 'weekends', 'weeknumbers', 'months', 'disabled', 'readonly', 'reason', 'startprompt', 'endprompt', 'weekheading'] as const;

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
  #days: unknown;
  /** The days picked, with several. */
  #several: readonly string[] = [];
  /** The first month shown. */
  #from = '';
  #shape = '';
  #row: HTMLElement | undefined;
  #months: readonly Month[] = [];
  #cells: readonly HTMLTableCellElement[] = [];
  #prompt: HTMLElement | undefined;
  #why: HTMLElement | undefined;

  /** What the page last gave, so a pick is kept until the page gives something new. */
  #given: { readonly start: string; readonly end: string; readonly month: string; readonly days: string } | undefined;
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

  /** The days picked with several, as a list, or as JSON in the attribute. */
  get days(): unknown {
    if (this.#days !== undefined) return this.#days;
    const raw = this.getAttribute('days');
    if (raw === null || raw.trim() === '') return undefined;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      console.warn('InRegisterAi: the days attribute of day-grid is not JSON. No day is picked.');
      return undefined;
    }
  }

  set days(next: unknown) {
    this.#days = next;
    if (this.isConnected) this.update();
  }

  get #pick(): 'one' | 'range' | 'several' {
    return this.choice('pick', ['one', 'range', 'several'] as const, 'one');
  }

  get #range(): boolean {
    return this.#pick === 'range';
  }

  get #count(): number {
    return this.getAttribute('months') === '2' ? 2 : 1;
  }

  /** The day a week starts on: the page's, or else the language's. */
  get #start(): number {
    const named = STARTS.indexOf(this.getAttribute('firstday') as (typeof STARTS)[number]);
    return named < 0 ? firstWeekday(this.locale()) : named;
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
    const given = this.days;
    const days = Array.isArray(given) ? given.map(readDay).filter(day => day !== '').sort() : [];
    const now = { start: readDay(this.getAttribute('start')), end: readDay(this.getAttribute('end')), month: readMonth(this.getAttribute('month')), days: days.join(' ') };
    const before = this.#given;
    this.#given = now;
    if (before === undefined || before.start !== now.start || before.end !== now.end) {
      const moved = now.start !== this.#first;
      this.#first = now.start;
      this.#last = this.#range && now.end >= now.start ? now.end : '';
      this.#anchor = '';
      if (before === undefined || moved) this.#day = this.#first;
    }
    if (before === undefined || before.days !== now.days) {
      this.#several = days;
      if (this.#day === '') this.#day = days[0] ?? '';
    }
    if (this.#day === '') this.#day = today();
    // The month moves the stop with it, to the same date of that month.
    if (now.month !== '' && now.month !== before?.month && now.month !== this.#from) {
      this.#from = now.month;
      if (!this.#shows(this.#day)) {
        const day = `${now.month}-01`;
        this.#day = addDays(day, Math.min(Number(this.#day.slice(8)), Number(addDays(addMonths(day, 1), -1).slice(8))) - 1);
      }
    }
    this.#day = this.#hold(this.#day);
    this.#draw();
    // Put on the page once it is written, so the browser hears of one new table and not of each cell's every name.
    if (this.#row?.parentElement !== this) this.replaceChildren(this.#row as HTMLElement, this.#prompt as HTMLElement, this.#why as HTMLElement);
    // Why the grid is off is written by the base after this draw, and is tied to each month then.
    if (this.flag('disabled')) queueMicrotask(() => this.#tie());
    else this.#tie();
  }

  #tie(): void {
    // One left from before the grid was on again is taken off by the base after this draw, and is no reason now.
    const note = this.flag('disabled') ? this.querySelector(':scope > [data-ir-reason]') : null;
    for (const { table } of this.#months) this.pass(table, 'aria-describedby', note?.id);
  }

  /** Whether a day's month is one of those shown. */
  #shows(day: string): boolean {
    const month = monthOf(day);
    return month >= this.#from && month <= monthOf(addMonths(`${this.#from}-01`, this.#count - 1));
  }

  #make(): void {
    if (this.#prompt === undefined) {
      const row = document.createElement('div');
      row.className = 'ir:flex ir:flex-wrap ir:items-start ir:gap-ir-4';
      const prompt = document.createElement('div');
      // Said when it changes, so a person who cannot see the grid knows the first day was taken and the last is wanted.
      prompt.setAttribute('role', 'status');
      const why = document.createElement('div');
      for (const line of [prompt, why]) line.className = 'ir:pt-ir-1 ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted ir:empty:hidden';
      this.#row = row;
      this.#prompt = prompt;
      this.#why = why;
    }
    // A table is made once, and again only where its shape changes: how many months, and whether weeks are numbered.
    const shape = `${this.#count} ${this.flag('weeknumbers')}`;
    if (shape === this.#shape) return;
    this.#shape = shape;
    this.#months = Array.from({ length: this.#count }, () => this.#month(this.flag('weeknumbers'), this.#count > 1));
    this.#cells = this.#months.flatMap(one => one.cells);
    this.#row?.replaceChildren(...this.#months.map(one => one.table));
  }

  #month(numbered: boolean, captioned: boolean): Month {
    const table = document.createElement('table');
    table.className = 'ir:ir-days ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink';
    table.setAttribute('role', 'grid');
    // Two months side by side each say which they are, to the eye. The table's name says it to a screen reader.
    const caption = captioned ? document.createElement('caption') : undefined;
    if (caption !== undefined) {
      caption.setAttribute('aria-hidden', 'true');
      caption.className = 'ir:pb-ir-1 ir:text-ir-size-small';
      table.append(caption);
    }
    const row = (): HTMLTableRowElement => document.createElement('tr');
    const head = document.createElement('thead');
    const names = row();
    const cell = (scope: 'col' | 'row'): HTMLTableCellElement => {
      const made = document.createElement('th');
      made.scope = scope;
      made.className = 'ir:text-ir-size-small ir:text-ir-muted';
      return made;
    };
    const corner = numbered ? cell('col') : undefined;
    const heads = Array.from({ length: DAYS }, () => cell('col'));
    names.append(...(corner === undefined ? [] : [corner]), ...heads);
    head.append(names);
    const body = document.createElement('tbody');
    const cells: HTMLTableCellElement[] = [];
    const weeks: HTMLTableCellElement[] = [];
    for (let week = 0; week < ROWS; week += 1) {
      const line = row();
      if (numbered) {
        const number = cell('row');
        weeks.push(number);
        line.append(number);
      }
      for (let index = 0; index < DAYS; index += 1) {
        const day = document.createElement('td');
        day.setAttribute('role', 'gridcell');
        day.className = 'ir:ir-focus-inset';
        cells.push(day);
        line.append(day);
      }
      body.append(line);
    }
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
    return { table, caption, corner, heads, cells, weeks };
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
    if (this.#months.length === 0) return;
    const language = this.locale();
    const count = this.#count;
    // The months shown follow the day that holds the stop: it is never off the screen.
    const at = monthOf(this.#day);
    if (this.#from === '' || at < this.#from) this.#from = at;
    else if (!this.#shows(this.#day)) this.#from = monthOf(addMonths(`${at}-01`, 1 - count));
    const refused = this.#refused();
    const now = today();
    const pass = (element: Element, name: string, value: string | undefined): void => this.pass(element, name, value);
    const several = this.#pick === 'several';
    const off = this.flag('disabled');
    const fixed = this.flag('readonly');
    const outside = this.flag('outside');
    const weekend = this.flag('weekends') ? weekendDays(language) : [];
    const first = this.#start;
    const names = weekdays(language, first, this.choice('weekdaynames', ['short', 'narrow'] as const, 'short'));
    // While the other end is waited for, the range is drawn as far as the pointer, or else the stop, so it is seen before it is picked.
    const reaching = this.#anchor === '' ? '' : this.#over || this.#day;
    const [from, to] = this.#anchor === '' ? [this.#first, this.#last || this.#first] : ([this.#anchor, reaching].sort() as [string, string]);
    this.#months.forEach((shown, which) => {
      const month = monthOf(addMonths(`${this.#from}-01`, which));
      const { table } = shown;
      const name = monthAndYear(language, month);
      pass(table, 'aria-label', name);
      if (shown.caption !== undefined) this.setText(shown.caption, name);
      pass(table, 'aria-multiselectable', this.#range || several ? 'true' : undefined);
      pass(table, 'aria-disabled', off ? 'true' : undefined);
      pass(table, 'aria-readonly', fixed ? 'true' : undefined);
      if (shown.corner !== undefined) {
        const word = this.getAttribute('weekheading') ?? '';
        pass(shown.corner, 'aria-label', word);
        pass(shown.corner, 'abbr', word);
      }
      names.forEach(({ short, long, day }, index) => {
        const head = shown.heads[index];
        if (head === undefined) return;
        pass(head, 'abbr', long);
        pass(head, 'aria-label', long);
        pass(head, 'data-ir-weekend', weekend.includes(day) ? 'true' : undefined);
        this.setText(head, short);
      });
      const start = `${month}-01`;
      const skipped = (weekdayOf(start) - first + DAYS) % DAYS;
      shown.cells.forEach((cell, index) => {
        const day = addDays(start, index - skipped);
        const inside = monthOf(day) === month;
        // Days of the months either side are drawn when asked for, and with two months only at the outer ends, so none shows twice.
        const drawn = inside || (outside && (index < skipped ? which === 0 : which === count - 1));
        if (index % DAYS === 0) {
          // A row with no day of the month keeps its height, so the grid is as tall in every month, and is not read out.
          const empty = !inside && index > skipped && !drawn;
          pass(cell.parentElement as Element, 'aria-hidden', empty ? 'true' : undefined);
          const number = shown.weeks[index / DAYS];
          // The week is numbered by its Thursday, which every row of seven days has one of.
          if (number !== undefined) this.setText(number, empty ? '' : String(isoWeek(addDays(day, (4 - first + DAYS) % DAYS))));
        }
        if (!drawn) {
          for (const name of ['data-ir-day', 'data-ir-pick', 'data-ir-off', 'data-ir-weekend', 'aria-label', 'aria-selected', 'aria-current', 'aria-disabled', 'tabindex']) pass(cell, name, undefined);
          this.setText(cell, '');
          cell.classList.remove('ir:text-ir-muted');
          return;
        }
        const reach = this.#hold(day) === day;
        const why = reach ? firstRefused(day, day, refused)?.reason : undefined;
        const picked = several ? this.#several.includes(day) : from !== '' && day >= from && day <= to;
        const chosen = !several && this.#anchor !== '' ? day === this.#anchor : picked;
        pass(cell, 'data-ir-day', day);
        pass(cell, 'data-ir-pick', !picked ? undefined : several || from === to ? 'only' : day === from ? 'first' : day === to ? 'last' : 'between');
        pass(cell, 'data-ir-off', !reach || off ? 'outside' : why === undefined ? undefined : 'refused');
        // A day of another month is quieter. What is picked or refused is drawn over that.
        cell.classList.toggle('ir:text-ir-muted', !inside);
        pass(cell, 'data-ir-weekend', weekend.includes(weekdayOf(day)) ? 'true' : undefined);
        pass(cell, 'aria-label', why === undefined ? fullDay(language, day) : `${fullDay(language, day)}, ${why}`);
        pass(cell, 'aria-selected', String(chosen));
        pass(cell, 'aria-current', day === now ? 'date' : undefined);
        pass(cell, 'aria-disabled', !off && reach && why === undefined ? undefined : 'true');
        // A day out of reach is never the stop, so nothing has to say why. A refused day is, and says it.
        pass(cell, 'tabindex', !reach ? undefined : day === this.#day ? '0' : '-1');
        this.setText(cell, dayNumber(language, day));
      });
    });
    this.setText(this.#prompt as Node, !this.#range || off || fixed ? '' : (this.getAttribute(this.#anchor === '' ? 'startprompt' : 'endprompt') ?? ''));
    this.setText(this.#why as Node, firstRefused(this.#day, this.#day, refused)?.reason ?? '');
    this.#tell(this.#from);
  }

  /** Says which month is shown, and the ones either side that hold a day in reach, once it is on the page and each time it changes. */
  #tell(month: string): void {
    const before = addDays(`${month}-01`, -1);
    // The next month is one on, and is offered while the month after the last one shown has a day in reach.
    const after = addMonths(`${month}-01`, this.#count);
    const detail = { month, previous: this.#hold(before) === before ? monthOf(before) : '', next: this.#hold(after) === after ? monthOf(addMonths(`${month}-01`, 1)) : '', year: month.slice(0, 4), monthofyear: month.slice(5) };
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
    const inWeek = (weekdayOf(day) - this.#start + DAYS) % DAYS;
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
    if (this.flag('disabled')) return;
    if (this.flag('readonly') || firstRefused(day, day, refused) !== undefined) return this.#move(day);
    if (this.#pick === 'several') {
      this.#several = this.#several.includes(day) ? this.#several.filter(one => one !== day) : [...this.#several, day].sort();
      this.#move(day);
      this.raise('change', { start: '', end: '', days: [...this.#several] });
      return;
    }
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
