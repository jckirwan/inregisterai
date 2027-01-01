import { IrBlock, reflect } from './base.ts';
import { addDays, addMonths, dayNumber, firstRefused, firstWeekday, fullDay, held, isoWeek, monthAndYear, monthOf, readDay, readMonth, readUnavailable, today, weekdayOf, weekdays, weekendDays, type Unavailable } from './dates.ts';
import { closedPeriods, codeOf, endOf, levels, pageOf, PERIODS, readPeriod, startOf, type Period, type Unit } from './periods.ts';
import { rootOf } from './root.ts';

const ROWS = 6;
const DAYS = 7;

/** The days a week may start on, by name, from 0 for Sunday. */
const STARTS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

const UNITS = ['day', 'month', 'quarter', 'year', 'decade'] as const;
/** The text slots a page may give the quarters' words in, the first quarter first. */
const QUARTERS = ['firstquarter', 'secondquarter', 'thirdquarter', 'fourthquarter'] as const;

/** Scripts whose short weekday names still read when cut to two letters. Others keep the short name. */
const CUTS = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]{2}/u;

/** A short name cut to two letters. */
const twoLetters = (short: string): string => (CUTS.test(short) ? Array.from(short).slice(0, 2).join('') : short);

/** One month's table, or one page of periods, made once: its heads, its cells a row at a time, and the week numbers. */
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
 * With `pick: week` one press picks the whole week (0202). With `unit` the cells are months, quarters, years or decades
 * instead of days, with the same keys, band and preview, and the value is written `2026-12`, `2026-Q4`, `2026` or `2020`.
 * With `view`, a level above the unit is shown to move by: a press there goes down a level and raises `view`, and picks nothing.
 *
 * The cells are made once and written again, so focus and a pointer stay where they are as the month changes.
 */
export class IrDayGrid extends IrBlock {
  static readonly observedAttributes = ['month', 'pick', 'start', 'end', 'days', 'min', 'max', 'unavailable', 'tap', 'firstday', 'weekdaynames', 'outside', 'weekends', 'weeknumbers', 'months', 'disabled', 'readonly', 'reason', 'startprompt', 'endprompt', 'weekheading', 'unit', 'view', 'notes', 'promptunseen', 'fullwidth', 'firstquarter', 'secondquarter', 'thirdquarter', 'fourthquarter'] as const;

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
  #notes: unknown;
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
  #given: { readonly unit: Unit; readonly start: string; readonly end: string; readonly month: string; readonly days: string } | undefined;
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

  /** Words drawn in a day, as a list, or as JSON in the attribute. */
  get notes(): unknown {
    if (this.#notes !== undefined) return this.#notes;
    const raw = this.getAttribute('notes');
    if (raw === null || raw.trim() === '') return undefined;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      console.warn('InRegisterAi: the notes attribute of day-grid is not JSON. No day has a note.');
      return undefined;
    }
  }

  set notes(next: unknown) {
    this.#notes = next;
    if (this.isConnected) this.update();
  }

  /** What a cell is: a day, or a longer period. */
  get #unit(): Unit {
    return this.choice('unit', UNITS, 'day');
  }

  /** The level on screen: the view where it is above what is picked, else what is picked. */
  get #shown(): Unit {
    const chain = levels(this.#unit);
    const view = this.choice('view', UNITS, this.#unit);
    return chain.includes(view) ? view : this.#unit;
  }

  /** Whether a press moves about a wider level and picks nothing. */
  get #moving(): boolean {
    return this.#shown !== this.#unit;
  }

  get #pick(): 'one' | 'range' | 'several' | 'week' {
    const pick = this.choice('pick', ['one', 'range', 'several', 'week'] as const, 'one');
    return pick === 'week' && this.#unit !== 'day' ? 'one' : pick;
  }

  get #count(): number {
    return this.#shown === 'day' && this.getAttribute('months') === '2' ? 2 : 1;
  }

  /** The day a week starts on: the page's, or else the language's. */
  get #start(): number {
    const named = STARTS.indexOf(this.getAttribute('firstday') as (typeof STARTS)[number]);
    return named < 0 ? firstWeekday(this.locale()) : named;
  }

  /** The least and the greatest, as the first day of the period that holds each, so a period with any day in reach is in reach. */
  get #least(): string {
    return startOf(readDay(this.getAttribute('min')), this.#shown);
  }

  get #greatest(): string {
    return startOf(readDay(this.getAttribute('max')), this.#shown);
  }

  #hold(day: string): string {
    return held(day, this.#least, this.#greatest);
  }

  /** The first and last day of the week that holds a day, held within the least and greatest. */
  #weekOf(day: string): [string, string] {
    const first = addDays(day, -((weekdayOf(day) - this.#start + DAYS) % DAYS));
    return [this.#hold(first), this.#hold(addDays(first, DAYS - 1))];
  }

  /** The closed days, or the periods that are closed whole. */
  #refused(): readonly Unavailable[] {
    const days = readUnavailable(this.unavailable);
    const shown = this.#shown;
    return shown === 'day' ? days : closedPeriods(days, shown);
  }

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const unit = this.#unit;
    // Cells that are made again, as a level changes, take the focus the old ones had.
    const focused = rootOf(this).activeElement;
    const had = focused !== null && focused !== this && this.contains(focused);
    this.#make();
    const given = this.days;
    const days = Array.isArray(given) ? given.map(one => readPeriod(one, unit)).filter(day => day !== '').sort() : [];
    const now = { unit, start: readPeriod(this.getAttribute('start'), unit), end: readPeriod(this.getAttribute('end'), unit), month: readMonth(this.getAttribute('month')), days: days.join(' ') };
    const before = this.#given?.unit === unit ? this.#given : undefined;
    this.#given = now;
    if (before === undefined || before.start !== now.start || before.end !== now.end) {
      const moved = now.start !== this.#first;
      this.#first = now.start;
      this.#last = this.#pick === 'range' && now.end >= now.start ? now.end : '';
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
        this.#day = addDays(day, Math.min(Number((this.#day || day).slice(8)), Number(addDays(addMonths(day, 1), -1).slice(8))) - 1);
      }
    }
    // A wider level keeps the day itself, so coming back down lands where the person was.
    if (this.#shown === 'day') this.#day = this.#hold(this.#day);
    this.#draw();
    // Put on the page once it is written, so the browser hears of one new table and not of each cell's every name.
    if (this.#row?.parentElement !== this) this.replaceChildren(this.#row as HTMLElement, this.#prompt as HTMLElement, this.#why as HTMLElement);
    if (had && !this.contains(rootOf(this).activeElement)) this.#cells.find(cell => cell.getAttribute('tabindex') === '0')?.focus();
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
    const shown = this.#shown;
    if (shown !== 'day') return day !== '' && pageOf(day, shown) === pageOf(`${this.#from}-01`, shown);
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
    // A table is made once, and again only where its shape changes: the level, how many months, and whether weeks are numbered.
    const shown = this.#shown;
    const numbered = shown === 'day' && this.flag('weeknumbers');
    const shape = `${shown} ${this.#count} ${numbered}`;
    if (shape === this.#shape) return;
    this.#shape = shape;
    // A table there is takes the new rows itself, so the grid a person is reading is not thrown away as the level changes.
    const tables = this.#months.map(one => one.table);
    this.#months = Array.from({ length: this.#count }, (_, at) => (shown === 'day' ? this.#month(numbered, this.#count > 1, tables[at]) : this.#periods(shown, tables[at])));
    this.#cells = this.#months.flatMap(one => one.cells);
    this.#row?.replaceChildren(...this.#months.map(one => one.table));
  }

  #month(numbered: boolean, captioned: boolean, kept?: HTMLTableElement): Month {
    const table = kept ?? document.createElement('table');
    table.replaceChildren();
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
    if (table !== kept) this.#listen(table);
    return { table, caption, corner, heads, cells, weeks };
  }

  /** A page of months, quarters, years or decades: a grid with no heads, so the first Tab stop is a cell. */
  #periods(unit: Period, kept?: HTMLTableElement): Month {
    const table = kept ?? document.createElement('table');
    table.replaceChildren();
    table.className = 'ir:ir-days ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink';
    table.setAttribute('role', 'grid');
    const body = document.createElement('tbody');
    const { size, columns } = PERIODS[unit];
    const cells: HTMLTableCellElement[] = [];
    let line: HTMLTableRowElement | undefined;
    for (let index = 0; index < size; index += 1) {
      if (index % columns === 0) {
        line = document.createElement('tr');
        body.append(line);
      }
      const cell = document.createElement('td');
      cell.setAttribute('role', 'gridcell');
      cell.className = 'ir:ir-focus-inset';
      cells.push(cell);
      line?.append(cell);
    }
    table.append(body);
    if (table !== kept) this.#listen(table);
    return { table, caption: undefined, corner: undefined, heads: [], cells, weeks: [] };
  }

  #listen(table: HTMLTableElement): void {
    table.addEventListener('keydown', event => this.#onKey(event));
    table.addEventListener('click', event => {
      const day = this.#dayAt(event.target);
      if (day !== '') this.#press(day);
    });
    table.addEventListener('pointerover', event => {
      // A preview of what a press would take: the range as far as here, or the whole week.
      const day = this.#anchor === '' && this.#pick !== 'week' ? '' : this.#dayAt(event.target);
      if (day === this.#over) return;
      this.#over = day;
      this.#draw();
    });
    table.addEventListener('pointerleave', () => {
      if (this.#over === '') return;
      this.#over = '';
      this.#draw();
    });
  }

  /** The day a press or a key fell on, or nothing for a head, an empty cell or a day out of reach. */
  #dayAt(target: EventTarget | null): string {
    const cell = target instanceof Element ? target.closest('td') : null;
    return cell !== null && cell.hasAttribute('tabindex') ? (cell.dataset['irDay'] ?? '') : '';
  }

  #draw(): void {
    if (this.#months.length === 0) return;
    const language = this.locale();
    const count = this.#count;
    // The months shown follow the day that holds the stop: it is never off the screen.
    const shown = this.#shown;
    const at = monthOf(this.#day);
    if (shown !== 'day') this.#from = monthOf(pageOf(this.#day, shown));
    else if (this.#from === '' || at < this.#from) this.#from = at;
    else if (!this.#shows(this.#day)) this.#from = monthOf(addMonths(`${at}-01`, 1 - count));
    const refused = this.#refused();
    const now = startOf(today(), shown);
    const pass = (element: Element, name: string, value: string | undefined): void => this.pass(element, name, value);
    const pick = this.#pick;
    const moving = this.#moving;
    const several = !moving && pick === 'several';
    const week = !moving && pick === 'week';
    const off = this.flag('disabled');
    const fixed = this.flag('readonly');
    const outside = this.flag('outside');
    const weekend = this.flag('weekends') ? weekendDays(language) : [];
    const first = this.#start;
    const form = this.choice('weekdaynames', ['short', 'narrow', 'two'] as const, 'short');
    const names = weekdays(language, first, form === 'narrow' ? 'narrow' : 'short').map(one => (form === 'two' ? { ...one, short: twoLetters(one.short) } : one));
    // While the other end is waited for, the range is drawn as far as the pointer, or else the stop, so it is seen before it is picked.
    const reaching = this.#anchor === '' ? '' : this.#over || this.#day;
    // While a wider level is moved about, the period that holds what is picked is marked.
    let [from, to] = this.#anchor === '' ? [this.#first, this.#last || this.#first] : ([this.#anchor, reaching].sort() as [string, string]);
    if (moving) [from, to] = [startOf(this.#first, shown), startOf(this.#last || this.#first, shown)];
    else if (week && from !== '') [from, to] = this.#weekOf(from);
    const [overFrom, overTo] = week && this.#over !== '' ? this.#weekOf(this.#over) : ['', ''];
    const notes = this.#noted();
    if (shown !== 'day') this.#drawPeriods(shown, { language, now, from, to, moving, several, off, fixed, refused });
    else this.#months.forEach((page, which) => {
      const month = monthOf(addMonths(`${this.#from}-01`, which));
      const { table } = page;
      const name = monthAndYear(language, month);
      pass(table, 'aria-label', name);
      if (page.caption !== undefined) this.setText(page.caption, name);
      pass(table, 'aria-multiselectable', several || (!moving && (pick === 'range' || week)) ? 'true' : undefined);
      pass(table, 'aria-disabled', off ? 'true' : undefined);
      pass(table, 'aria-readonly', fixed ? 'true' : undefined);
      if (page.corner !== undefined) {
        const word = this.getAttribute('weekheading') ?? '';
        pass(page.corner, 'aria-label', word);
        pass(page.corner, 'abbr', word);
      }
      names.forEach(({ short, long, day }, index) => {
        const head = page.heads[index];
        if (head === undefined) return;
        pass(head, 'abbr', long);
        pass(head, 'aria-label', long);
        pass(head, 'data-ir-weekend', weekend.includes(day) ? 'true' : undefined);
        this.setText(head, short);
      });
      const start = `${month}-01`;
      const skipped = (weekdayOf(start) - first + DAYS) % DAYS;
      page.cells.forEach((cell, index) => {
        const day = addDays(start, index - skipped);
        const inside = monthOf(day) === month;
        // Days of the months either side are drawn when asked for, and with two months only at the outer ends, so none shows twice.
        const drawn = inside || (outside && (index < skipped ? which === 0 : which === count - 1));
        if (index % DAYS === 0) {
          // A row with no day of the month keeps its height, so the grid is as tall in every month, and is not read out.
          const empty = !inside && index > skipped && !drawn;
          pass(cell.parentElement as Element, 'aria-hidden', empty ? 'true' : undefined);
          const number = page.weeks[index / DAYS];
          // The week is numbered by its Thursday, which every row of seven days has one of.
          if (number !== undefined) this.setText(number, empty ? '' : String(isoWeek(addDays(day, (4 - first + DAYS) % DAYS))));
        }
        if (!drawn) {
          for (const name of ['data-ir-day', 'data-ir-pick', 'data-ir-off', 'data-ir-weekend', 'data-ir-over', 'aria-label', 'aria-selected', 'aria-current', 'aria-disabled', 'tabindex']) pass(cell, name, undefined);
          this.setText(cell, '');
          cell.classList.remove('ir:text-ir-muted');
          return;
        }
        const reach = this.#hold(day) === day;
        const why = reach ? firstRefused(day, day, refused)?.reason : undefined;
        const picked = several ? this.#several.includes(day) : from !== '' && day >= from && day <= to;
        const chosen = !several && this.#anchor !== '' ? day === this.#anchor : picked;
        const note = notes.get(day);
        pass(cell, 'data-ir-over', overFrom !== '' && day >= overFrom && day <= overTo ? 'true' : undefined);
        pass(cell, 'data-ir-day', day);
        pass(cell, 'data-ir-pick', !picked ? undefined : several || from === to ? 'only' : day === from ? 'first' : day === to ? 'last' : 'between');
        pass(cell, 'data-ir-off', !reach || off ? 'outside' : why === undefined ? undefined : 'refused');
        // A day of another month is quieter. What is picked or refused is drawn over that.
        cell.classList.toggle('ir:text-ir-muted', !inside);
        pass(cell, 'data-ir-weekend', weekend.includes(weekdayOf(day)) ? 'true' : undefined);
        pass(cell, 'aria-label', [fullDay(language, day), note, why].filter(one => one !== undefined && one !== '').join(', '));
        pass(cell, 'aria-selected', String(chosen));
        pass(cell, 'aria-current', day === now ? 'date' : undefined);
        pass(cell, 'aria-disabled', !off && reach && why === undefined ? undefined : 'true');
        // A day out of reach is never the stop, so nothing has to say why. A refused day is, and says it.
        pass(cell, 'tabindex', !reach ? undefined : day === this.#day ? '0' : '-1');
        this.#write(cell, dayNumber(language, day), note);
      });
    });
    const prompt = this.#prompt as HTMLElement;
    // Said and not drawn, for a page whose own words already say what to do.
    prompt.classList.toggle('ir:sr-only', this.flag('promptunseen'));
    this.setText(prompt, pick !== 'range' || moving || off || fixed ? '' : (this.getAttribute(this.#anchor === '' ? 'startprompt' : 'endprompt') ?? ''));
    this.setText(this.#why as Node, firstRefused(this.#day, this.#day, refused)?.reason ?? '');
    this.#tell(this.#from);
  }

  /** The words of each day that has some. */
  #noted(): ReadonlyMap<string, string> {
    const given: unknown = this.notes;
    const made = new Map<string, string>();
    for (const one of Array.isArray(given) ? (given as unknown[]) : []) {
      const { date, label } = (typeof one === 'object' && one !== null ? one : {}) as Record<string, unknown>;
      const day = readDay(date);
      if (day !== '' && typeof label === 'string' && label.trim() !== '') made.set(day, made.has(day) ? `${made.get(day)}, ${label}` : label);
    }
    return made;
  }

  /** A day's number, with its words under it where it has some. */
  #write(cell: HTMLTableCellElement, number: string, note: string | undefined): void {
    if (note === undefined) return this.setText(cell, number);
    if (cell.firstChild?.textContent === number && cell.querySelector('span')?.textContent === note) return;
    const words = document.createElement('span');
    words.className = 'ir:block ir:text-ir-size-small ir:break-words ir:pointer-events-none';
    words.textContent = note;
    cell.replaceChildren(number, words);
  }

  #drawPeriods(
    unit: Period,
    now: { readonly language: string; readonly now: string; readonly from: string; readonly to: string; readonly moving: boolean; readonly several: boolean; readonly off: boolean; readonly fixed: boolean; readonly refused: readonly Unavailable[] },
  ): void {
    const page = this.#months[0];
    if (page === undefined) return;
    const { table } = page;
    const { language, from, to, moving, several, off, fixed, refused } = now;
    const range = !moving && this.#pick === 'range';
    const stop = this.#hold(startOf(this.#day, unit));
    const first = `${this.#from}-01`;
    this.pass(table, 'aria-label', this.#title(language));
    this.pass(table, 'aria-multiselectable', range || several ? 'true' : undefined);
    this.pass(table, 'aria-disabled', off ? 'true' : undefined);
    this.pass(table, 'aria-readonly', fixed ? 'true' : undefined);
    page.cells.forEach((cell, index) => {
      const day = addMonths(first, index * PERIODS[unit].months);
      const reach = this.#hold(day) === day;
      const why = reach ? firstRefused(day, day, refused)?.reason : undefined;
      const picked = several ? this.#several.includes(day) : from !== '' && day >= from && day <= to;
      const chosen = !several && this.#anchor !== '' ? day === this.#anchor : picked;
      const { short, long } = this.#named(language, day, unit);
      this.pass(cell, 'data-ir-day', day);
      this.pass(cell, 'data-ir-pick', !picked ? undefined : several || from === to ? 'only' : day === from ? 'first' : day === to ? 'last' : 'between');
      this.pass(cell, 'data-ir-off', !reach || off ? 'outside' : why === undefined ? undefined : 'refused');
      // The words shown come first in the name, as whole words (WCAG 2.5.3): `Feb` is no part of `February 2026`.
      const named = ` ${long} `.includes(` ${short} `) ? long : `${short}, ${long}`;
      this.pass(cell, 'aria-label', why === undefined ? named : `${named}, ${why}`);
      this.pass(cell, 'aria-selected', String(chosen));
      this.pass(cell, 'aria-current', day === now.now ? 'date' : undefined);
      this.pass(cell, 'aria-disabled', !off && reach && why === undefined ? undefined : 'true');
      this.pass(cell, 'tabindex', !reach ? undefined : day === stop ? '0' : '-1');
      this.setText(cell, short);
    });
  }

  /** What a period's cell shows and says: the language's own month names and figures, or the page's words for a quarter. */
  #named(language: string, day: string, unit: Period): { readonly short: string; readonly long: string } {
    const at = (value: string): Date => new Date(`${value}T00:00:00Z`);
    const format = (options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat(language, { ...options, calendar: 'gregory', timeZone: 'UTC' });
    if (unit === 'month') return { short: format({ month: 'short' }).format(at(day)), long: format({ month: 'long', year: 'numeric' }).format(at(day)) };
    if (unit === 'quarter') {
      const end = at(endOf(day, unit));
      const long = format({ month: 'long', year: 'numeric' }).formatRange(at(day), end);
      const word = this.getAttribute(QUARTERS[Math.floor((Number(day.slice(5, 7)) - 1) / 3)] ?? '');
      return word === null || word === '' ? { short: format({ month: 'short' }).formatRange(at(day), end), long } : { short: word, long: `${word}, ${long}` };
    }
    const years = format({ year: 'numeric' });
    const short = unit === 'year' ? years.format(at(day)) : years.formatRange(at(day), at(endOf(day, unit)));
    return { short, long: short };
  }

  /** The words for what is on screen: a month and its year, a year, or the years a page of years or decades covers. */
  #title(language: string): string {
    const shown = this.#shown;
    if (shown === 'day') {
      const last = monthOf(addMonths(`${this.#from}-01`, this.#count - 1));
      return this.#count === 1 ? monthAndYear(language, this.#from) : `${monthAndYear(language, this.#from)} – ${monthAndYear(language, last)}`;
    }
    const years = new Intl.DateTimeFormat(language, { year: 'numeric', calendar: 'gregory', timeZone: 'UTC' });
    const first = new Date(`${this.#from}-01T00:00:00Z`);
    if (shown === 'month' || shown === 'quarter') return years.format(first);
    return years.formatRange(first, new Date(`${addDays(addMonths(`${this.#from}-01`, PERIODS[shown].months * PERIODS[shown].size), -1)}T00:00:00Z`));
  }

  /**
   * Says which month is shown, or the first of the page of periods, the ones either side that hold a day in reach, the words for
   * it and the level above, once it is on the page and each time it changes.
   */
  #tell(month: string): void {
    const shown = this.#shown;
    const start = `${month}-01`;
    const span = shown === 'day' ? 1 : PERIODS[shown].months * PERIODS[shown].size;
    const count = shown === 'day' ? this.#count : 1;
    // In a page of periods the one before ends where this one starts, so its last period is the one that must be in reach.
    const before = shown === 'day' ? addDays(start, -1) : addMonths(start, -PERIODS[shown].months);
    const after = addMonths(start, count * span);
    const chain = levels(this.#unit);
    const detail = {
      month,
      previous: this.#hold(before) === before ? monthOf(addMonths(start, -span)) : '',
      next: this.#hold(after) === after ? monthOf(addMonths(start, span)) : '',
      year: month.slice(0, 4),
      monthofyear: month.slice(5),
      title: this.#title(this.locale()),
      above: chain[chain.indexOf(shown) + 1] ?? '',
    };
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
    const shown = this.#shown;
    let to = moves[event.key];
    if (shown !== 'day') {
      const { months: step, size, columns } = PERIODS[shown];
      const cell = this.#cells.findIndex(one => one.dataset['irDay'] === day);
      const on = (by: number) => (): string => addMonths(day, by * step);
      const page = event.shiftKey ? 10 * size : size;
      const periods: Readonly<Record<string, () => string>> = {
        ArrowRight: on(forward),
        ArrowLeft: on(-forward),
        ArrowDown: on(columns),
        ArrowUp: on(-columns),
        Home: on(-(cell % columns)),
        End: on(Math.min(size - 1 - cell, columns - 1 - (cell % columns))),
        PageDown: on(page),
        PageUp: on(-page),
      };
      to = periods[event.key];
    }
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
    if (this.#moving) {
      // Down a level, to the period that was pressed. Nothing is picked, so a read only grid can be moved about too.
      const chain = levels(this.#unit);
      const down = chain[chain.indexOf(this.#shown) - 1] ?? this.#unit;
      this.#move(day);
      this.raise('view', { view: down === this.#unit ? '' : down, month: monthOf(day) });
      return;
    }
    if (this.#pick === 'week') {
      const [first, last] = this.#weekOf(day);
      const closed = firstRefused(first, last, refused);
      // A week with a closed day in it is not taken: the press goes to that day, which says why.
      if (closed !== undefined) return this.#move(closed.day);
      if (this.flag('readonly')) return this.#move(day);
      this.#first = first;
      this.#move(day);
      this.raise('change', { start: first, end: last });
      return;
    }
    if (this.flag('readonly') || firstRefused(day, day, refused) !== undefined) return this.#move(day);
    const code = (start: string): string => codeOf(start, this.#unit);
    if (this.#pick === 'several') {
      this.#several = this.#several.includes(day) ? this.#several.filter(one => one !== day) : [...this.#several, day].sort();
      this.#move(day);
      this.raise('change', { start: '', end: '', days: this.#several.map(code) });
      return;
    }
    if (this.#pick !== 'range') {
      this.#first = day;
      this.#move(day);
      this.raise('change', { start: code(day), end: '' });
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
    this.raise('change', { start: code(first), end: code(last) });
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
