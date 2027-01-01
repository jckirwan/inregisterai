import { IrBlock, reflect } from './base.ts';
import { firstWeekday } from './dates.ts';
import { listOf, type Row } from './plot-data.ts';
import { focusedIn } from './root.ts';
import { DAY, lanesOf, readMoment, writeMoment } from './schedule-time.ts';

const STEPS = { quarter: 15, half: 30, hour: 60 } as const;
/** The most events one is said to follow: each is a line drawn and a name said. */
const MOST_AFTER = 32;
const MOVES = ['earlier', 'later', 'back', 'forward', 'shorter', 'longer'] as const;
type Move = (typeof MOVES)[number];

interface Item {
  readonly id: string;
  readonly title: string;
  start: number;
  end: number;
  resource: string;
  readonly colour: number;
  /** A whole day or days: drawn in the row over the time grid, and `end` names its last day. */
  readonly allday: boolean;
  /** The events this one follows, by id: a line is drawn from each, and it moves as they do. */
  readonly after: readonly string[];
}

/**
 * One lane of the grid: a column of the time grid, a row of a timeline, or a week of a month. It starts at `base`, shows the
 * minutes `from` to `to` after it, and moves by `step` minutes.
 */
interface Column {
  readonly base: number;
  readonly from: number;
  readonly to: number;
  readonly step: number;
  readonly resource: string;
  readonly name: string;
  /** The row of whole days over the time grid. */
  readonly allday: boolean;
}

interface Drag {
  readonly what: 'move' | 'resize' | 'make';
  readonly item: Item | undefined;
  readonly pointer: number;
  /** When the event, or the stretch being made, began and ended as the pointer took hold. */
  readonly start: number;
  readonly end: number;
  /** Where the pointer took hold, and the lane it took hold in. */
  readonly grabbed: number;
  readonly column: number;
  readonly allday: boolean;
  now: { start: number; end: number; column: number };
  moved: boolean;
}

const VIEWS = ['time', 'timeline', 'days', 'month'] as const;
const floorDay = (minutes: number): number => Math.floor(minutes / DAY) * DAY;
const clamp = (value: number, least: number, most: number): number => Math.min(Math.max(value, least), most);
/** Where the days a stretch covers end: the day after its last. A whole-day event's `end` is its last day. */
const dayEnd = (one: { readonly start: number; readonly end: number; readonly allday: boolean }): number =>
  Math.max(one.allday ? floorDay(one.end) + DAY : Math.ceil(one.end / DAY) * DAY, floorDay(one.start) + DAY);
/** The time a clock on the wall says now, in the minutes used here. */
const clockNow = (): number => {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes()) / 60_000;
};
const SIZES = { regular: 1, large: 1.5, xlarge: 2 } as const;

/**
 * Whether what a server drew is just what was made here. A style is compared as the browser reads it, since a server writes
 * the same one in other words and order, such as the three parts of `flex` for the one.
 */
const declared = (element: Element): string => {
  const { style } = element as HTMLElement;
  return Array.from(style, name => `${name}:${style.getPropertyValue(name)}${style.getPropertyPriority(name)}`).sort().join(';');
};
function same(drawn: Node, made: Node): boolean {
  if (!(drawn instanceof Element && made instanceof Element)) return drawn.isEqualNode(made);
  if (drawn.namespaceURI !== made.namespaceURI || drawn.localName !== made.localName) return false;
  if (drawn.attributes.length !== made.attributes.length || drawn.childNodes.length !== made.childNodes.length) return false;
  for (const { name, value } of made.attributes) {
    if (name === 'style' ? declared(drawn) !== declared(made) : drawn.getAttribute(name) !== value) return false;
  }
  return [...made.childNodes].every((node, at) => same(drawn.childNodes[at]!, node));
}

/**
 * An event is as tall as its time, so its words may not fit. They wrap, and it grows to hold them all while it is pointed at,
 * pressed or has the focus, over what is under it (WCAG 1.4.12).
 */
const EVENT =
  'ir:absolute ir:overflow-hidden ir:wrap-anywhere ir:hover:min-h-fit ir:hover:z-10 ir:focus:min-h-fit ir:focus:z-10 ir:ir-focus ir:rounded-ir-control ir:text-start ir:border-solid ir:border-(length:--rule-width) ir:cursor-pointer ir:p-ir-1';

/**
 * `ir-schedule`: events on a grid of time, by their start and end (0182). Props: `events`, `start`, `days`, `resources`,
 * `from`, `to`, `step`, `edit`. Text slots: `label` (required), `hint`. Slots: `earlier`, `later`, `back`, `forward`, `shorter`,
 * `longer`, a button in each.
 *
 * A column is a day, or with `resources` one of them on the day `start`. Events that overlap stand side by side. The grid is one
 * stop of the Tab key: the arrows go from event to event, End goes to a free time and Enter opens or makes. With `edit` an event
 * is moved and made longer or shorter by dragging it, by Alt with the arrows (Shift too for its end), and by the buttons of the
 * slots, which show while an event is in hand. A new one is made by dragging or tapping empty time, or from the free time. It
 * raises `move`, `make` and `open`, and draws the change at once: a new list of `events` replaces what it drew. With no label
 * nothing is drawn.
 *
 * `view` says how it is laid out (0205). `time`, the default, has columns of days or resources with the hours down. `timeline`
 * has a row for each resource, or each day, with the hours across. `days` has a row for each resource and the days across,
 * `span` of them, and an event is a bar as long as it runs. `month` has a week in each row. An event with `allday` stands in a
 * row over the time grid. `now` draws a line at the present time. An event's `after` names those it follows: a line is drawn
 * from each in a timeline or days view, and it moves when they do.
 */
export class IrSchedule extends IrBlock {
  protected override get ownTurn(): boolean {
    return true;
  }
  static readonly observedAttributes = ['label', 'events', 'start', 'days', 'resources', 'from', 'to', 'step', 'edit', 'hint', 'tint', 'view', 'span', 'now', 'hourcycle', 'headlook', 'hourheight', 'follows', 'boxheight', 'cut'] as const;

  declare label: string;
  declare events: unknown;
  declare start: string;
  declare days: string;
  declare resources: unknown;
  declare from: string;
  declare to: string;
  declare step: string;
  declare edit: string;
  declare hint: string;
  declare view: string;
  declare span: string;
  declare now: string;
  declare hourcycle: string;
  declare headlook: string;
  declare hourheight: string;
  declare follows: string;
  declare boxheight: string;
  declare cut: string;
  #clock: ReturnType<typeof setTimeout> | undefined;

  /** What a person has moved since the list of events was last handed in, by id. */
  #changed = new Map<string, { start: number; end: number; resource: string }>();
  #given: unknown;
  /** The event in hand, whose buttons show. */
  #hand = '';
  /** The one item Tab reaches: an event's id, or nothing for the free time. */
  #stop: string | undefined;
  /** Where the next new event would go: the column, its start and its length, in minutes of the day. */
  #cursor = { column: 0, start: -1, length: 60 };
  #drag: Drag | undefined;
  #heard = false;
  /** Whether the words run right to left, asked once a draw for the views that lay time across. */
  #rtl = false;

  /** The head and the grid, by their mark: the same two elements from draw to draw. */
  #own = new Map<string, HTMLElement>();

  #slotted(): HTMLElement[] {
    return Array.from(this.querySelectorAll<HTMLElement>(':scope > [data-ir-slot]'));
  }

  disconnectedCallback(): void {
    this.#end?.();
    this.#drag = undefined;
    clearTimeout(this.#clock);
  }

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      // Only the schedule's own parts go: the buttons in the slots are the page's. The parts are kept, for when a name comes back.
      this.#own.forEach(part => part.remove());
      this.#slotted().forEach(tool => tool.style.setProperty('display', 'none', 'important'));
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    this.paint('ir:flex ir:flex-wrap ir:gap-ir-2 ir:min-w-0 ir:font-ir-body ir:text-ir-size-small ir:text-ir-ink');
    const held = this.events;
    if (held !== this.#given) {
      this.#given = held;
      this.#changed.clear();
    }
    // What a server drew: the events are handed over, and are not in the HTML, so a grid with some is left as it is until they come.
    const server = this.#own.size === 0 ? this.querySelector<HTMLElement>(':scope > [data-ir-part]') !== null : false;
    if (server && !this.events && this.querySelector('[data-ir-event][role="button"]') !== null && this.leftToDrawer()) return;
    this.#listen();
    if (server) this.#take(label);
    else this.#paintGrid(label);
    this.watchChildren(() => this.#showTools());
  }

  /**
   * Over what a server drew, the grid is drawn off the page first (0170). Each of its two parts that is just what was drawn is
   * kept, so focus stays in it, and the new one takes the place of any other. What is not the grid's or the page's goes.
   */
  #take(label: string): void {
    const drawn = document.createElement('div');
    const there = [...this.querySelectorAll<HTMLElement>(':scope > [data-ir-part]')];
    this.#paintGrid(label, drawn);
    const focus = this.contains(focusedIn(this)) ? (focusedIn(this) as HTMLElement) : undefined;
    const slots = this.querySelector(':scope > [data-ir-slot]');
    for (const made of [...drawn.children] as HTMLElement[]) {
      const mark = made.dataset['irPart']!;
      const old = there.find(part => part.dataset['irPart'] === mark);
      const keep = old !== undefined && same(old, made) ? old : made;
      this.#own.set(mark, keep);
      // One that stays is not moved, so it keeps the focus and nothing on the page changes.
      if (old === undefined) this.insertBefore(keep, slots);
      else if (keep !== old) old.replaceWith(keep);
    }
    for (const node of [...this.childNodes]) {
      const own = node instanceof Element && (this.#own.get(node.getAttribute('data-ir-part') ?? '') === node || node.hasAttribute('data-ir-slot') || node.hasAttribute('data-ir-reason'));
      // A comment shows nothing, and a framework may keep its place with one.
      if (!own && node.nodeType !== 8) node.remove();
    }
    if (focus !== undefined && !focus.isConnected) this.#refocus(focus);
    this.#showTools();
    this.#paintNow();
  }

  #listen(): void {
    if (this.#heard) return;
    this.#heard = true;
    this.addEventListener('keydown', event => this.#key(event));
    this.addEventListener('click', event => this.#click(event));
    this.addEventListener('press', event => this.#tool(event));
    this.addEventListener('focusin', event => this.#focused(event));
    this.addEventListener('pointerdown', event => this.#grab(event));
  }

  #minutes(): number {
    return STEPS[this.choice('step', ['quarter', 'half', 'hour'] as const, 'half')];
  }

  /** The first and last minute of the day that are shown. */
  #hours(): readonly [number, number] {
    const from = Math.min(Math.max(Math.floor(this.count('from') ?? 8), 0), 23);
    const to = Math.min(Math.max(Math.ceil(this.count('to') ?? 18), from + 1), 24);
    return [from * 60, to * 60];
  }

  #view(): (typeof VIEWS)[number] {
    return this.choice('view', VIEWS, 'time');
  }

  /** The first day shown, at midnight. */
  #first(): number {
    // With no start it is the day the visitor's own clock is on, as the line for now is.
    return floorDay(readMoment(this.getAttribute('start') ?? '') ?? clockNow());
  }

  #columns(): readonly Column[] {
    const view = this.#view();
    let first = this.#first();
    const resources = listOf(this.resources).filter(one => typeof one['id'] === 'string');
    const day = new Intl.DateTimeFormat(this.locale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
    const named = resources.map(one => ({ resource: one['id'] as string, name: typeof one['name'] === 'string' ? one['name'] : (one['id'] as string) }));
    const count = clamp(Math.floor(this.count('days') ?? 1), 1, 7);
    const [from, to] = this.#hours();
    const hours = { from, to, step: this.#minutes(), allday: false };
    if (view === 'month') {
      const date = new Date(first * 60_000);
      const start = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / 60_000;
      const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) / 60_000;
      const lead = (new Date(start * 60_000).getUTCDay() - firstWeekday(this.locale()) + 7) % 7;
      const weeks = Math.ceil((lead + (next - start) / DAY) / 7);
      return Array.from({ length: weeks }, (_, at) => {
        const base = start + (at * 7 - lead) * DAY;
        return { base, from: 0, to: 7 * DAY, step: DAY, resource: '', name: day.format(base * 60_000), allday: false };
      });
    }
    if (view === 'days') {
      const span = this.choice('span', ['week', 'fortnight', 'month'] as const, 'week');
      let length = span === 'fortnight' ? 14 : 7;
      if (span === 'month') {
        const date = new Date(first * 60_000);
        first = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / 60_000;
        length = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) / 60_000 - first) / DAY;
      }
      const whole = { base: first, from: 0, to: length * DAY, step: DAY, allday: false };
      return named.length > 0 ? named.map(one => ({ ...whole, ...one })) : [{ ...whole, resource: '', name: '' }];
    }
    const days = Array.from({ length: count }, (_, at) => ({ ...hours, base: first + at * DAY, resource: '', name: day.format((first + at * DAY) * 60_000) }));
    return named.length > 0 ? named.map(one => ({ ...hours, base: first, ...one })) : days;
  }

  /** The row of whole days over the time grid: one lane across the days, or one over each resource. Empty with no such event. */
  #wholeDays(columns: readonly Column[]): readonly Column[] {
    const first = columns[0];
    if (this.#view() !== 'time' || first === undefined) return [];
    const last = columns.at(-1)!;
    const resources = first.resource !== '';
    if (!this.#items().some(one => one.allday && one.start < last.base + DAY && dayEnd(one) > first.base)) return [];
    const whole = { from: 0, step: DAY, allday: true };
    return resources
      ? columns.map(column => ({ ...whole, base: column.base, to: DAY, resource: column.resource, name: column.name }))
      : [{ ...whole, base: first.base, to: columns.length * DAY, resource: '', name: '' }];
  }

  /** The lanes of one kind: the whole days, or all the others. */
  #lanes(allday: boolean): readonly Column[] {
    return allday ? this.#wholeDays(this.#columns()) : this.#columns();
  }

  #items(): readonly Item[] {
    return listOf(this.events).flatMap((one: Row, index) => {
      const id = typeof one['id'] === 'string' || typeof one['id'] === 'number' ? String(one['id']) : String(index);
      const changed = this.#changed.get(id);
      const start = changed?.start ?? readMoment(one['start']);
      if (start === undefined) return [];
      const allday = one['allday'] === true;
      const end = changed?.end ?? readMoment(one['end']) ?? (allday ? start : start + 60);
      const after = Array.isArray(one['after']) ? (one['after'] as readonly unknown[]).slice(0, MOST_AFTER).map(String) : [];
      const fill = /^data-([1-8])$/.exec(typeof one['fill'] === 'string' ? one['fill'] : '');
      return [{ id, title: typeof one['title'] === 'string' ? one['title'] : '', start, end: Math.max(end, start), allday, after, resource: changed?.resource ?? (typeof one['resource'] === 'string' ? one['resource'] : ''), colour: fill === null ? 1 : Number(fill[1]) }];
    });
  }

  #time(minutes: number): string {
    const clock = this.choice('hourcycle', ['', '12', '24'] as const, '');
    const cycle = clock === '' ? {} : ({ hourCycle: clock === '24' ? 'h23' : 'h12' } as const);
    return new Intl.DateTimeFormat(this.locale(), { hour: 'numeric', minute: '2-digit', timeZone: 'UTC', ...cycle }).format(minutes * 60_000);
  }

  #date(minutes: number): string {
    return new Intl.DateTimeFormat(this.locale(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(minutes * 60_000);
  }

  /** The words for when an event is: its hours, or its days where the grid counts days. */
  #when(item: Item): string {
    const days = dayEnd(item) - floorDay(item.start);
    if (item.allday) return days > DAY ? `${this.#date(item.start)} – ${this.#date(dayEnd(item) - DAY)}` : this.#date(item.start);
    const times = `${this.#time(item.start)} – ${this.#time(item.end)}`;
    return days > DAY ? `${this.#date(item.start)} – ${this.#date(dayEnd(item) - DAY)}, ${times}` : times;
  }

  /** The head, the lanes and the events. Every part is kept from draw to draw, so focus stays where it was. */
  #paintGrid(label: string, root: HTMLElement = this): void {
    const view = this.#view();
    const turned = view !== 'time';
    const columns = this.#columns();
    const whole = this.#wholeDays(columns);
    const [from, to] = this.#hours();
    const step = this.#minutes();
    const edit = this.flag('edit');
    const tall = SIZES[this.choice('hourheight', ['regular', 'large', 'xlarge'] as const, 'regular')];
    const items = this.#items();
    const titles = new Map(items.map(one => [one.id, one.title]));
    // Asked before anything is written, so the browser does not style the page again for each lane.
    this.#rtl = (turned || whole.length > 0) && getComputedStyle(this).direction === 'rtl';
    const part = <K extends keyof HTMLElementTagNameMap>(parent: Element, tag: K, mark: string): HTMLElementTagNameMap[K] => {
      let found = parent.querySelector<HTMLElement>(`:scope > [data-ir-part="${mark}"]`);
      if (found === null) {
        found = (parent === this ? this.#own.get(mark) : undefined) ?? document.createElement(tag);
        if (parent === this) this.#own.set(mark, found);
        found.dataset['irPart'] = mark;
        // The parts stand in their order, before the buttons the page put in the slots.
        // The head stands before the rest, which may be there first when it comes back.
        const after = mark === 'allday' ? parent.querySelector(':scope > [data-ir-part="body"]') : mark === 'head' ? parent.querySelector(':scope > [data-ir-part="allday"], :scope > [data-ir-part="body"]') : null;
        parent.insertBefore(found, after ?? (parent === this ? (this.querySelector(':scope > [data-ir-slot]') ?? null) : null));
      }
      return found as HTMLElementTagNameMap[K];
    };
    const focus = this.contains(focusedIn(this)) ? (focusedIn(this) as HTMLElement) : undefined;
    const percent = (minutes: number, lane: Column): string => `${Math.round(((minutes - lane.from) / (lane.to - lane.from)) * 10_000) / 100}%`;
    const share = (length: number, lane: Column): string => `${Math.round((length / (lane.to - lane.from)) * 10_000) / 100}%`;
    const corner = '4.5em';
    if (!turned) {
      const head = part(root, 'div', 'head');
      head.className = 'ir:flex ir:w-full ir:gap-ir-1';
      head.setAttribute('aria-hidden', 'true');
      this.fillWith(head, [undefined, ...columns].map((column, at) => {
        const cell = document.createElement('div');
        cell.className = at === 0 ? 'ir:shrink-0' : 'ir:min-w-0 ir:text-center ir:ir-clamp-1';
        cell.style.setProperty(at === 0 ? 'inline-size' : 'flex', at === 0 ? corner : '1 1 0');
        if (column === undefined) return cell;
        if (this.getAttribute('headlook') === 'number' && column.resource === '') {
          cell.className = 'ir:min-w-0 ir:flex ir:flex-col ir:items-center';
          const weekday = document.createElement('span');
          weekday.textContent = new Intl.DateTimeFormat(this.locale(), { weekday: 'short', timeZone: 'UTC' }).format(column.base * 60_000);
          cell.append(weekday, this.#number(column.base));
        } else cell.textContent = column.name;
        return cell;
      }));
    } else {
      // The head stands out of sight in every other view, so no part of the grid is thrown away as the view changes.
      const head = part(root, 'div', 'head');
      head.className = 'ir:hidden';
      head.setAttribute('aria-hidden', 'true');
      head.replaceChildren();
    }
    let above = root.querySelector<HTMLDivElement>(':scope > [data-ir-part="allday"]');
    const body = part(root, 'div', 'body');
    if (body.firstElementChild !== null && (body.dataset['irView'] ?? 'time') !== view) body.replaceChildren();
    if (turned) body.dataset['irView'] = view;
    else delete body.dataset['irView'];
    body.setAttribute('role', 'application');
    body.setAttribute('aria-label', label);

    /** One lane's box: made once for its number, dressed, and filled with its events. */
    const lane = (parent: HTMLElement, column: Column, at: number, flat: boolean): HTMLDivElement => {
      let box = parent.querySelector<HTMLDivElement>(`:scope > [data-ir-column="${at}"]`);
      if (box === null) {
        box = document.createElement('div');
        box.dataset['irColumn'] = String(at);
        parent.append(box);
      }
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', column.name === '' ? label : column.name);
      box.className = 'ir:relative ir:min-w-0 ir:border-solid ir:border-(length:--rule-width) ir:border-ir-line';
      box.style.setProperty('cursor', edit ? 'cell' : 'auto');
      const length = column.to - column.from;
      // A line for each hour, or for each day, drawn by the box itself.
      const every = column.step === DAY ? DAY : 60;
      const cell = Math.round((every / length) * 1_000_000) / 10_000;
      if (flat) {
        const way = this.#rtl ? 'to left' : 'to right';
        box.style.setProperty('background', `repeating-linear-gradient(${way}, var(--color-line) 0 var(--rule-width), transparent var(--rule-width) ${cell}%)`);
      } else {
        box.style.setProperty('flex', '1 1 0');
        // The hour is a setting of its own: a server's document drops a gradient with a sum of settings written inside it.
        box.style.setProperty('--ir-hour', `calc(var(--tap-compact) * ${tall * (60 / step)})`);
        box.style.setProperty('background', 'repeating-linear-gradient(to bottom, var(--color-line) 0 var(--rule-width), transparent var(--rule-width) var(--ir-hour))');
      }
      const day = column.step === DAY;
      const shown = items
        .filter(item => column.resource === '' || item.resource === column.resource)
        .filter(item => (turned ? true : item.allday === column.allday))
        .filter(item =>
          day || item.allday
            ? floorDay(item.start) < column.base + column.to && dayEnd(item) > column.base
            : item.start < column.base + column.to && Math.max(item.end, item.start + column.step) > column.base + column.from,
        )
        .sort((a, b) => a.start - b.start || b.end - a.end || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      // At least one step long, also where the first or last hour shown cuts it, so there is always enough of it to press (0029).
      const spans = shown.map(item => {
        const [first, last] = day || item.allday ? [floorDay(item.start), dayEnd(item)] : [item.start, item.end];
        const start = clamp(first - column.base, column.from, column.to - column.step);
        return { start, end: Math.min(Math.max(last - column.base, start + column.step), column.to) };
      });
      const lanes = lanesOf(spans);
      // A week of a month keeps a line for its days' numbers, over the events.
      const top = view === 'month' ? 1 : 0;
      if (flat) {
        // Weeks that share a named height are never less than their events need.
        const filled = view === 'month' && this.scaleStep('boxheight', '') !== '';
        box.style.removeProperty(filled ? 'block-size' : 'min-block-size');
        box.style.setProperty(filled ? 'min-block-size' : 'block-size', `calc(var(--tap-compact) * ${tall * 1.5 * Math.max(1, ...lanes.map(one => one.lanes)) + top})`);
      }
      const tiles = shown.map((item, index) => {
        let tile = box.querySelector<HTMLDivElement>(`:scope > [data-ir-event="${CSS.escape(item.id)}"]`);
        if (tile === null) {
          tile = document.createElement('div');
          tile.setAttribute('role', 'button');
          tile.dataset['irEvent'] = item.id;
          const title = document.createElement('div');
          const when = document.createElement('div');
          when.setAttribute('aria-hidden', 'true');
          tile.append(title, ' ', when);
          box.append(tile);
        }
        const { lane: row, lanes: wide } = lanes[index]!;
        if (flat) tile.dataset['irRow'] = String(row);
        const span = spans[index]!;
        tile.className = EVENT;
        const where = turned ? (column.resource === '' ? (view === 'timeline' ? column.name : '') : column.name) : column.name;
        // Where no column heads a day, the day is said with the hours.
        const dated = day && !item.allday && dayEnd(item) - floorDay(item.start) === DAY ? this.#date(item.start) : '';
        // The name starts with the words the tile shows, its title and then its time, so it can be asked for by them.
        tile.setAttribute('aria-label', [[item.title, this.#when(item)].filter(Boolean).join(' '), dated, where].filter(Boolean).join(', '));
        const follows = this.getAttribute('follows');
        const before = follows ? item.after.flatMap(id => titles.get(id) ?? []) : [];
        this.#hinted(tile, before.length > 0 ? `${follows} ${before.join(', ')}` : '');
        const style = tile.style;
        if (flat) {
          style.setProperty('inset-inline-start', percent(span.start, column));
          style.setProperty('inline-size', share(span.end - span.start, column));
          style.setProperty('top', `calc(var(--tap-compact) * ${tall * 1.5 * row + top})`);
          style.setProperty('block-size', `calc(var(--tap-compact) * ${tall * 1.5})`);
        } else {
          style.setProperty('top', percent(span.start, column));
          style.setProperty('block-size', share(span.end - span.start, column));
          style.setProperty('inset-inline-start', `${Math.round((row / wide) * 10_000) / 100}%`);
          style.setProperty('inline-size', `${Math.round(10_000 / wide) / 100}%`);
        }
        // A tint is the data colour's wash, with that colour as its edge so the event is still seen on the grid.
        const tint = this.flag('tint');
        const paint = tint ? `--wash-data-${item.colour}` : `--data-${item.colour}`;
        style.setProperty('background', `var(${paint})`);
        style.setProperty('color', `var(${paint}-text)`);
        style.setProperty('border-color', tint ? `var(${paint}-edge)` : 'var(--color-surface)');
        // A finger on an event that can be moved moves it. Elsewhere it scrolls the page as ever.
        style.setProperty('touch-action', edit ? 'none' : 'auto');
        // Cut to one line each, and whole again under the pointer and in focus.
        // Only a change is written: taking off a class that is not there leaves an empty `class` on a server.
        const cut = this.flag('cut');
        for (const line of [tile.children[0]!, tile.children[1]!]) if (line.classList.contains('ir:ir-cut-line') !== cut) line.classList.toggle('ir:ir-cut-line', cut);
        this.setText(tile.children[0] as HTMLElement, item.title);
        this.setText(tile.children[1] as HTMLElement, this.#when(item));
        return tile;
      });
      box.querySelectorAll<HTMLElement>(':scope > [data-ir-event]').forEach(one => !tiles.includes(one as HTMLDivElement) && one.remove());
      // The events are kept in the order they happen. One already in its place is not moved, so it keeps the focus.
      const offset = box.querySelectorAll(':scope > [data-ir-day]').length;
      tiles.forEach((tile, index) => box.children[index + offset] !== tile && box.insertBefore(tile, box.children[index + offset] ?? null));
      return box;
    };

    if (!turned) {
      body.className = 'ir:flex ir:w-full ir:gap-ir-1';
      // The grid a timeline or a month laid out goes with it.
      for (const name of ['grid-template-columns', 'grid-template-rows']) if (body.style.getPropertyValue(name) !== '') body.style.removeProperty(name);
      body.style.setProperty('block-size', `calc(var(--tap-compact) * ${(tall * (to - from)) / step})`);
      const scale = part(body, 'div', 'scale');
      scale.setAttribute('aria-hidden', 'true');
      scale.className = 'ir:relative ir:shrink-0 ir:text-ir-muted';
      scale.style.setProperty('inline-size', corner);
      this.fillWith(scale, Array.from({ length: (to - from) / 60 }, (_, at) => {
        const hour = document.createElement('div');
        hour.className = 'ir:absolute ir:whitespace-nowrap';
        hour.style.setProperty('top', `${Math.round((at * 60 * 10_000) / (to - from)) / 100}%`);
        hour.textContent = this.#time(from + at * 60);
        return hour;
      }));
      body.querySelectorAll(':scope > [data-ir-column]').forEach((one, at) => at >= columns.length && one.remove());
      columns.forEach((column, at) => lane(body, column, at, false));
      if (whole.length === 0) above?.remove();
      else {
        above = part(root, 'div', 'allday');
        above.className = 'ir:flex ir:w-full ir:gap-ir-1';
        above.setAttribute('role', 'application');
        above.setAttribute('aria-label', label);
        const space = part(above, 'div', 'corner');
        space.className = 'ir:shrink-0';
        space.style.setProperty('inline-size', corner);
        // Their numbers come after those of the time grid.
        above.querySelectorAll<HTMLElement>(':scope > [data-ir-column]').forEach(one => Number(one.dataset['irColumn']) >= columns.length + whole.length && one.remove());
        whole.forEach((column, at) => lane(above!, column, columns.length + at, true));
        above.querySelectorAll<HTMLElement>(':scope > [data-ir-column]').forEach(one => one.style.setProperty('flex', '1 1 0'));
      }
    } else {
      above?.remove();
      this.#turnedGrid(body, columns, view, lane);
    }
    this.#paintCursor(body, columns);
    this.#roam(root);
    this.#showTools();
    if (root !== this) return;
    this.#paintNow();
    if (focus !== undefined && focus.isConnected === false) this.#refocus(focus);
    else if (focus !== undefined && focusedIn(this) !== focus) focus.focus({ preventScroll: true });
  }

  /** A day's number, filled in a circle on today, so today is a shape as well as a colour. */
  #number(day: number): HTMLElement {
    const number = document.createElement('span');
    number.className = 'ir:inline-flex ir:items-center ir:justify-center ir:min-w-ir-tap ir:aspect-square ir:rounded-full ir:text-ir-size-heading';
    if (day === floorDay(clockNow())) {
      number.dataset['irToday'] = '';
      number.style.setProperty('background', 'var(--color-text)');
      number.style.setProperty('color', 'var(--color-surface)');
    }
    number.textContent = new Intl.DateTimeFormat(this.locale(), { day: 'numeric', timeZone: 'UTC' }).format(day * 60_000);
    return number;
  }

  /** A timeline, a span of days or a month: a head row, then a row for each lane, with its name before it where it has one. */
  #turnedGrid(body: HTMLElement, columns: readonly Column[], view: string, lane: (parent: HTMLElement, column: Column, at: number, flat: boolean) => HTMLDivElement): void {
    const first = columns[0]!;
    const named = view !== 'month' && columns.some(column => column.name !== '');
    const marks = view === 'month' ? 7 : (first.to - first.from) / (first.step === DAY ? DAY : 60);
    const height = view === 'month' ? this.space(['boxheight']) : '';
    body.className = `ir:grid ir:w-full ir:overflow-x-auto ${height}`.trim();
    body.style.removeProperty('block-size');
    // With a height, the weeks share what the names of the days leave.
    if (height === '') body.style.removeProperty('grid-template-rows');
    else body.style.setProperty('grid-template-rows', `auto repeat(${columns.length}, minmax(min-content, 1fr))`);
    // Each hour or day is wide enough to press twice over, and a grid wider than its room scrolls in its own box.
    const least = view === 'month' ? '0' : `calc(var(--tap-compact) * ${marks * 2})`;
    body.style.setProperty('grid-template-columns', `${named ? 'minmax(0, 8em) ' : ''}minmax(${least}, 1fr)`);
    const track = named ? '2' : '1';
    const own = (mark: string): HTMLDivElement => {
      let found = body.querySelector<HTMLDivElement>(`:scope > [data-ir-part="${mark}"]`);
      if (found === null) {
        found = document.createElement('div');
        found.dataset['irPart'] = mark;
        body.append(found);
      }
      return found;
    };
    const top = own('days');
    top.setAttribute('aria-hidden', 'true');
    top.className = view === 'month' ? 'ir:grid ir:grid-cols-7 ir:text-center ir:text-ir-muted' : 'ir:flex ir:text-ir-muted';
    top.style.setProperty('grid-column', track);
    top.style.setProperty('grid-row', '1');
    const weekday = new Intl.DateTimeFormat(this.locale(), { weekday: 'short', timeZone: 'UTC' });
    this.fillWith(top, Array.from({ length: marks }, (_, at) => {
      const cell = document.createElement('div');
      cell.className = 'ir:min-w-0 ir:whitespace-nowrap ir:overflow-hidden';
      if (view !== 'month') cell.style.setProperty('flex', '1 1 0');
      if (view === 'month') cell.textContent = weekday.format((first.base + at * DAY) * 60_000);
      else if (view === 'days') cell.append(this.#number(first.base + at * DAY));
      else cell.textContent = this.#time(first.from + at * 60);
      return cell;
    }));
    body.querySelectorAll<HTMLElement>(':scope > [data-ir-column]').forEach(one => Number(one.dataset['irColumn']) >= columns.length && one.remove());
    body.querySelectorAll<HTMLElement>(':scope > [data-ir-name]').forEach(one => (!named || Number(one.dataset['irName']) >= columns.length) && one.remove());
    const month = new Date((first.base + 7 * DAY) * 60_000).getUTCMonth();
    columns.forEach((column, at) => {
      const box = lane(body, column, at, true);
      box.style.setProperty('grid-column', track);
      box.style.setProperty('grid-row', String(at + 2));
      if (view === 'month') {
        Array.from({ length: 7 }, (_, index) => {
          const day = column.base + index * DAY;
          let cell = box.querySelector<HTMLDivElement>(`:scope > [data-ir-day="${index}"]`);
          if (cell === null) {
            cell = document.createElement('div');
            cell.dataset['irDay'] = String(index);
            cell.setAttribute('aria-hidden', 'true');
            box.insertBefore(cell, box.children[index] ?? null);
          }
          cell.className = `ir:absolute ir:top-0 ir:text-center ir:pointer-events-none${new Date(day * 60_000).getUTCMonth() === month ? '' : ' ir:text-ir-muted'}`;
          cell.style.setProperty('inset-inline-start', `${Math.round((index * 10_000) / 7) / 100}%`);
          cell.style.setProperty('inline-size', `${Math.round(10_000 / 7) / 100}%`);
          const number = this.#number(day);
          number.classList.remove('ir:text-ir-size-heading', 'ir:min-w-ir-tap');
          number.classList.add('ir:px-ir-1');
          if (!cell.firstElementChild?.isEqualNode(number)) cell.replaceChildren(number);
        });
      }
      if (!named) return;
      let name = body.querySelector<HTMLDivElement>(`:scope > [data-ir-name="${at}"]`);
      if (name === null) {
        name = document.createElement('div');
        name.dataset['irName'] = String(at);
        name.setAttribute('aria-hidden', 'true');
        body.append(name);
      }
      name.className = 'ir:min-w-0 ir:wrap-anywhere ir:p-ir-1';
      name.style.setProperty('grid-column', '1');
      name.style.setProperty('grid-row', String(at + 2));
      this.setText(name, column.name);
    });
    if (view !== 'month') this.#paintLinks(body, columns, track);
  }

  /**
   * The lines from each event to those that follow it: along from its end, down or up, and in to the start of the other, with a
   * point there. Drawn in shares of the lanes' own height, so nothing is measured. The words are on the events themselves.
   */
  #paintLinks(body: HTMLElement, columns: readonly Column[], track: string): void {
    let drawing = body.querySelector<SVGSVGElement>(':scope > [data-ir-links]');
    const items = this.#items();
    if (!items.some(item => item.after.length > 0)) {
      drawing?.remove();
      return;
    }
    const day = columns[0]!.step === DAY;
    const places = new Map<string, { x1: number; x2: number; y: number }>();
    let total = 0;
    const boxes = columns.map((_, at) => body.querySelector<HTMLElement>(`:scope > [data-ir-column="${at}"]`)!);
    boxes.forEach((box, at) => {
      const column = columns[at]!;
      const tiles = [...box.querySelectorAll<HTMLElement>(':scope > [data-ir-event]')];
      const rows = tiles.map(tile => Number(tile.dataset['irRow'] ?? 0));
      const height = Math.max(1, ...rows.map(row => row + 1));
      tiles.forEach((tile, index) => {
        const item = items.find(one => one.id === tile.dataset['irEvent'])!;
        const [first, last] = day ? [floorDay(item.start), dayEnd(item)] : [item.start, item.end];
        const x = (moment: number): number => clamp(((moment - column.base - column.from) / (column.to - column.from)) * 100, 0, 100);
        places.set(item.id, { x1: x(first), x2: x(last), y: total + rows[index]! + 0.5 });
      });
      total += height;
    });
    const SVG = 'http://www.w3.org/2000/svg';
    if (drawing === null) {
      drawing = document.createElementNS(SVG, 'svg');
      drawing.setAttribute('data-ir-links', '');
      drawing.setAttribute('aria-hidden', 'true');
      drawing.setAttribute('focusable', 'false');
      body.append(drawing);
    }
    drawing.setAttribute('class', 'ir:w-full ir:h-full ir:pointer-events-none ir:overflow-hidden ir:z-1');
    drawing.style.setProperty('grid-column', track);
    drawing.style.setProperty('grid-row', `2 / span ${columns.length}`);
    const rtl = this.#rtl;
    const made: SVGElement[] = [];
    const line = (x1: number, y1: number, x2: number, y2: number): void => {
      const one = document.createElementNS(SVG, 'line');
      for (const [name, value] of [['x1', rtl ? 100 - x1 : x1], ['x2', rtl ? 100 - x2 : x2], ['y1', (y1 / total) * 100], ['y2', (y2 / total) * 100]] as const) one.setAttribute(name, `${Math.round(value * 100) / 100}%`);
      one.setAttribute('stroke', 'currentColor');
      made.push(one);
    };
    for (const item of items) {
      const to = places.get(item.id);
      if (to === undefined) continue;
      for (const id of item.after) {
        const from = places.get(id);
        if (from === undefined) continue;
        line(from.x2, from.y, from.x2, to.y);
        line(from.x2, to.y, to.x1, to.y);
        const point = document.createElementNS(SVG, 'svg');
        point.setAttribute('x', `${Math.round((rtl ? 100 - to.x1 : to.x1) * 100) / 100}%`);
        point.setAttribute('y', `${Math.round((to.y / total) * 10_000) / 100}%`);
        point.setAttribute('overflow', 'visible');
        const tip = document.createElementNS(SVG, 'path');
        tip.setAttribute('d', rtl ? 'M0 0l6 -4v8z' : 'M0 0l-6 -4v8z');
        tip.setAttribute('fill', 'currentColor');
        point.append(tip);
        made.push(point);
      }
    }
    drawing.replaceChildren(...made);
  }

  /** The line at the present time, and the wait for the next minute. With no `now`, nothing is made and nothing waits. */
  #paintNow(): void {
    clearTimeout(this.#clock);
    const view = this.#view();
    const at = clockNow();
    let shown = false;
    const columns = this.flag('now') && view !== 'month' ? this.#columns() : [];
    for (const box of this.querySelectorAll<HTMLElement>('[data-ir-column]')) {
      const column = columns[Number(box.dataset['irColumn'])];
      const minute = column === undefined ? 0 : at - column.base;
      const here = column !== undefined && minute >= column.from && minute <= column.to;
      let line = box.querySelector<HTMLDivElement>(':scope > [data-ir-now]');
      if (!here) {
        line?.remove();
        continue;
      }
      shown = true;
      if (line === null) {
        line = document.createElement('div');
        line.dataset['irNow'] = '';
        line.setAttribute('aria-hidden', 'true');
        box.append(line);
      }
      const across = view === 'time';
      line.className = 'ir:absolute ir:pointer-events-none ir:z-1 ir:border-solid ir:border-(color:--color-text)';
      line.style.setProperty(across ? 'top' : 'inset-inline-start', `${Math.round(((minute - column.from) / (column.to - column.from)) * 10_000) / 100}%`);
      line.style.setProperty(across ? 'inset-inline' : 'inset-block', '0');
      line.style.setProperty(across ? 'border-block-start-width' : 'border-inline-start-width', 'calc(var(--rule-width) * 2)');
    }
    // Only while the line is on the page, or today is shown and the hours have not begun, is the next minute waited for.
    const today = columns.some(column => at >= column.base && at < column.base + Math.max(column.to, DAY));
    if (this.isConnected && (shown || today)) this.#clock = setTimeout(() => this.#paintNow(), 60_000 - (Date.now() % 60_000));
  }

  /** An event that went to another column is a new button there: the focus follows it. */
  #refocus(gone: HTMLElement): void {
    const id = gone.dataset['irEvent'];
    if (id !== undefined) this.querySelector<HTMLElement>(`[data-ir-event="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }

  #hinted(element: HTMLElement, more = ''): void {
    const hint = [more, this.flag('edit') ? (this.getAttribute('hint') ?? '') : ''].filter(words => words !== '').join('. ');
    if (hint) element.setAttribute('aria-description', hint);
    else element.removeAttribute('aria-description');
  }

  /** A free time to make an event from, reached with End, shown while it has the focus and drawn while a drag makes one. */
  #paintCursor(body: HTMLElement, columns: readonly Column[]): void {
    let cursor = body.querySelector<HTMLDivElement>('[data-ir-cursor]');
    if (!this.flag('edit') || columns.length === 0) {
      cursor?.remove();
      return;
    }
    const drag = this.#drag?.what === 'make' && this.#drag.moved && !this.#drag.allday ? this.#drag.now : undefined;
    const at = Math.min(drag?.column ?? this.#cursor.column, columns.length - 1);
    const lane = columns[at]!;
    const [start, end] = drag === undefined ? this.#free(lane) : [drag.start - lane.base, drag.end - lane.base];
    const box = body.querySelector(`[data-ir-column="${at}"]`);
    if (box === null) return;
    if (cursor === null) {
      cursor = document.createElement('div');
      cursor.setAttribute('role', 'button');
      cursor.dataset['irCursor'] = '';
    }
    if (cursor.parentNode !== box) box.append(cursor);
    const flat = this.#view() !== 'time';
    cursor.className = `ir:absolute ir:ir-focus ir:rounded-ir-control ir:border-solid ir:border-(length:--rule-width) ir:pointer-events-none ir:text-center ir:text-ir-ink ir:bg-ir-surface ${flat ? 'ir:h-full' : 'ir:w-full'}`;
    const words = lane.step === DAY ? this.#date(lane.base + start) + (end - start > DAY ? ` – ${this.#date(lane.base + end - DAY)}` : '') : `${this.#time(start)} – ${this.#time(end)}`;
    const named = lane.name !== '' && this.#view() !== 'month' && (this.#view() !== 'days' || lane.resource !== '');
    cursor.setAttribute('aria-label', [words, named ? lane.name : ''].filter(Boolean).join(', '));
    this.#hinted(cursor);
    const length = lane.to - lane.from;
    cursor.style.setProperty(flat ? 'inset-inline-start' : 'top', `${Math.round(((start - lane.from) / length) * 10_000) / 100}%`);
    cursor.style.setProperty(flat ? 'inline-size' : 'block-size', `${Math.round(((end - start) / length) * 10_000) / 100}%`);
    if (flat) cursor.style.setProperty('top', '0');
    cursor.style.setProperty('opacity', drag !== undefined || focusedIn(this) === cursor ? '0.9' : '0');
    this.setText(cursor, words);
  }

  /** Where the free time stands in a lane: its start and end, from the lane's base. */
  #free(lane: Column): readonly [number, number] {
    const start = clamp(this.#cursor.start < 0 ? lane.from : this.#cursor.start, lane.from, lane.to - lane.step);
    return [start, Math.min(start + Math.max(this.#cursor.length, lane.step), lane.to)];
  }

  /** The events in the order the arrows take them: a column at a time, earliest first. */
  #tiles(root: ParentNode = this): readonly HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>('[data-ir-event]')];
  }

  /** One stop for Tab: the event last moved to, the first one, or the free time when there is none. */
  #roam(root: ParentNode = this): void {
    const tiles = this.#tiles(root);
    const cursor = root.querySelector<HTMLElement>('[data-ir-cursor]');
    const held = this.#stop === '' ? cursor : tiles.find(tile => tile.dataset['irEvent'] === this.#stop);
    const stop = held ?? tiles[0] ?? cursor;
    for (const item of [...tiles, ...(cursor === null ? [] : [cursor])]) item.tabIndex = item === stop ? 0 : -1;
  }

  /** The page's buttons that do what a drag does show while there is an event in hand. */
  #showTools(): void {
    const held = this.flag('edit') && this.#items().some(one => one.id === this.#hand);
    for (const tool of this.querySelectorAll<HTMLElement>(':scope > [data-ir-slot]')) {
      if (held) tool.style.removeProperty('display');
      else if (tool.style.display !== 'none') tool.style.setProperty('display', 'none', 'important');
    }
  }

  /** A press on the button of a slot moves the event in hand as that slot says. */
  #tool(event: Event): void {
    const slot = [...this.children].find(child => child.contains(event.target as Node))?.getAttribute('data-ir-slot');
    const move = MOVES.find(one => one === slot);
    const item = this.#items().find(one => one.id === this.#hand);
    if (move !== undefined && item !== undefined && this.flag('edit')) this.#commit(item, this.#after(item, move));
  }

  #item(element: Element | null): Item | undefined {
    const id = element?.closest<HTMLElement>('[data-ir-event]')?.dataset['irEvent'];
    return id === undefined ? undefined : this.#items().find(one => one.id === id);
  }

  #columnOf(item: Item, columns: readonly Column[]): number {
    const at = columns.findIndex(column =>
      column.resource === '' ? item.start >= column.base && item.start < column.base + Math.max(column.to, DAY) : column.resource === item.resource,
    );
    return Math.max(at, 0);
  }

  /** Where an event would be after one move, kept inside the hours and lanes shown. */
  #after(item: Item, move: Move): { start: number; end: number; resource: string } {
    const whole = item.allday && this.#view() === 'time';
    const columns = this.#lanes(whole);
    const here = this.#columnOf(item, columns);
    const lane = columns[here];
    let { start, end, resource } = item;
    if (lane === undefined) return { start, end, resource };
    const step = lane.step;
    const last = columns.at(-1)!;
    let way: Move = move;
    // Whole days over columns of days move along them, as the columns under them do.
    if (whole && lane.resource === '' && (move === 'back' || move === 'forward')) way = move === 'back' ? 'earlier' : 'later';
    if (way === 'earlier' || way === 'later') {
      const by = way === 'later' ? step : -step;
      const length = end - start;
      if (step === DAY) {
        const day = floorDay(start);
        const moved = clamp(day + by, columns[0]!.base, last.base + last.to - DAY) - day;
        start += moved;
        end += moved;
      } else {
        start = clamp(start + by, lane.base + lane.from, lane.base + Math.max(lane.to - length, lane.from));
        end = start + length;
      }
    } else if (way === 'shorter' || way === 'longer') {
      const by = way === 'longer' ? step : -step;
      if (step === DAY) {
        if (dayEnd({ start, end: end + by, allday: item.allday }) - floorDay(start) >= DAY && (by > 0 || dayEnd(item) - floorDay(start) > DAY)) end = Math.max(end + by, start);
      } else end = clamp(end + by, start + step, lane.base + lane.to);
    } else {
      const next = columns[clamp(here + (way === 'forward' ? 1 : -1), 0, columns.length - 1)]!;
      resource = next.resource === '' ? resource : next.resource;
      start += next.base - lane.base;
      end += next.base - lane.base;
    }
    return { start, end, resource };
  }

  /** The events that follow one, and those that follow them, moved as far as it was. The page is told of each. */
  #follow(id: string, by: number): void {
    if (by === 0) return;
    const items = this.#items();
    // Who follows whom, read once, so a long chain costs its length however it is ordered.
    const followers = new Map<string, Item[]>();
    for (const item of items) {
      for (const one of item.after) {
        const list = followers.get(one);
        if (list === undefined) followers.set(one, [item]);
        else list.push(item);
      }
    }
    const moved = new Set([id]);
    // A set is walked in the order it grows, and takes each event once, so a ring of them ends.
    for (const from of moved) {
      for (const item of followers.get(from) ?? []) {
        if (moved.has(item.id)) continue;
        moved.add(item.id);
        const next = { start: item.start + by, end: item.end + by, resource: item.resource };
        this.#changed.set(item.id, next);
        this.raise('move', { id: item.id, start: writeMoment(next.start), end: writeMoment(next.end), resource: next.resource });
      }
    }
  }

  /** Draws the change at once and tells the page, when something did change. */
  #commit(item: Item, next: { start: number; end: number; resource: string }): void {
    if (next.start === item.start && next.end === item.end && next.resource === item.resource) return;
    this.#changed.set(item.id, next);
    this.#stop = item.id;
    this.#paintGrid(this.getAttribute('label') ?? '');
    this.raise('move', { id: item.id, start: writeMoment(next.start), end: writeMoment(next.end), resource: next.resource });
    // A move takes those that follow with it. A change of length does not.
    if (next.end - next.start !== item.end - item.start || !this.#items().some(one => one.after.includes(item.id))) return;
    this.#follow(item.id, next.start - item.start);
    this.#paintGrid(this.getAttribute('label') ?? '');
  }

  #make(column: Column, start: number, end: number): void {
    // Whole days end on their last day, as an `allday` event says it.
    this.raise('make', { start: writeMoment(column.base + start), end: writeMoment(column.base + (column.allday ? end - DAY : end)), resource: column.resource });
  }

  #focused(event: Event): void {
    const target = event.target as HTMLElement;
    const cursor = this.querySelector<HTMLElement>('[data-ir-cursor]');
    cursor?.style.setProperty('opacity', target === cursor ? '0.9' : '0');
    const item = this.#item(target);
    if (item === undefined && target !== cursor) return;
    this.#stop = item?.id ?? '';
    this.#roam();
    if (item === undefined || item.id === this.#hand) return;
    this.#hand = item.id;
    this.#showTools();
  }

  /** A press on an event takes it in hand and opens it. One on the free time makes an event there. */
  #click(event: Event): void {
    const target = event.target as HTMLElement;
    if (target.closest('[data-ir-cursor]') !== null) {
      const columns = this.#columns();
      const column = columns[Math.min(this.#cursor.column, columns.length - 1)];
      if (column !== undefined) this.#make(column, ...this.#free(column));
      return;
    }
    const item = this.#item(target);
    if (item === undefined) return;
    this.#hand = item.id;
    this.#showTools();
    this.raise('open', { id: item.id });
  }

  #focusOn(element: HTMLElement | null | undefined): void {
    element?.focus({ preventScroll: true });
    element?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  #key(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.#drag !== undefined) {
      event.preventDefault();
      this.#finish(false);
      return;
    }
    const target = event.target as HTMLElement;
    const item = this.#item(target);
    const free = target.closest('[data-ir-cursor]') !== null;
    if ((item === undefined && !free) || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      target.click();
      return;
    }
    const rtl = getComputedStyle(this).direction === 'rtl';
    const across = event.key === (rtl ? 'ArrowLeft' : 'ArrowRight') ? 1 : event.key === (rtl ? 'ArrowRight' : 'ArrowLeft') ? -1 : 0;
    const down = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    const tiles = this.#tiles();
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      this.#focusOn(event.key === 'Home' ? (tiles[0] ?? target) : (this.querySelector<HTMLElement>('[data-ir-cursor]') ?? tiles.at(-1)));
      return;
    }
    if (across === 0 && down === 0) return;
    event.preventDefault();
    // In a timeline, days or month view the arrows are turned: along the line is time, and up and down are the lanes.
    const turned = this.#view() !== 'time';
    const [lanes, time] = turned ? [down, across] : [across, down];
    if (item !== undefined) {
      if (event.altKey) {
        const whole = item.allday && !turned;
        // Shift changes the end, with the arrows along time. In the row of whole days those are Left and Right.
        const along = whole ? across : time;
        if (!this.flag('edit') || (event.shiftKey && along === 0)) return;
        const move: Move = event.shiftKey ? (along > 0 ? 'longer' : 'shorter') : lanes !== 0 ? (lanes > 0 ? 'forward' : 'back') : time > 0 ? 'later' : 'earlier';
        this.#commit(item, this.#after(item, move));
        return;
      }
      const tile = target.closest<HTMLElement>('[data-ir-event]')!;
      const at = tiles.indexOf(tile);
      if (time !== 0) return this.#focusOn(tiles[at + time]);
      const column = Number(tile.closest<HTMLElement>('[data-ir-column]')!.dataset['irColumn']);
      const count = this.#columns().length;
      // The row of whole days is one step of the arrows: along it the events are taken in turn.
      if (column >= count) return this.#focusOn(tiles[at + lanes]);
      // The nearest lane that way with an event in it.
      for (let next = column + lanes; next >= 0 && next < count; next += lanes) {
        const found = this.querySelector<HTMLElement>(`[data-ir-column="${next}"] > [data-ir-event]`);
        if (found !== null) return this.#focusOn(found);
      }
      return;
    }
    const columns = this.#columns();
    const cursor = this.#cursor;
    cursor.column = clamp(cursor.column + lanes, 0, columns.length - 1);
    const lane = columns[cursor.column]!;
    const [start] = this.#free(lane);
    cursor.start = start;
    if (event.shiftKey) cursor.length = clamp(Math.max(cursor.length, lane.step) + time * lane.step, lane.step, lane.to - start);
    else cursor.start = clamp(start + time * lane.step, lane.from, lane.to - lane.step);
    this.#stop = '';
    this.#paintGrid(this.getAttribute('label') ?? '');
    this.#focusOn(this.querySelector<HTMLElement>('[data-ir-cursor]'));
  }

  /** The lane and the moment under a pointer, to the step. */
  #under(event: PointerEvent, allday: boolean, round: (value: number) => number): { column: number; moment: number } {
    const columns = this.#lanes(allday);
    const skip = allday ? this.#columns().length : 0;
    const turned = this.#view() !== 'time';
    const flat = turned || allday;
    const boxes = columns.map((_, at) => this.querySelector<HTMLElement>(`[data-ir-column="${skip + at}"]`)!);
    const inside = boxes.findIndex(box => {
      const edge = box.getBoundingClientRect();
      return turned ? event.clientY >= edge.top && event.clientY < edge.bottom : event.clientX >= edge.left && event.clientX < edge.right;
    });
    const column = inside >= 0 ? inside : (this.#drag?.now.column ?? 0);
    const lane = columns[column]!;
    const edge = boxes[column]!.getBoundingClientRect();
    const along = !flat
      ? (event.clientY - edge.top) / (edge.height || 1)
      : (getComputedStyle(this).direction === 'rtl' ? edge.right - event.clientX : event.clientX - edge.left) / (edge.width || 1);
    // A day is the one the pointer is in. A time is the step nearest, or the one before for a new event.
    const by = lane.step === DAY ? Math.floor : round;
    const most = lane.to - lane.from - (lane.step === DAY ? DAY : 0);
    return { column, moment: lane.base + lane.from + clamp(by((along * (lane.to - lane.from)) / lane.step) * lane.step, 0, most) };
  }

  #grab(event: PointerEvent): void {
    if (!this.flag('edit') || event.button !== 0 || this.#drag !== undefined) return;
    const target = event.target as HTMLElement;
    const item = this.#item(target);
    const box = target.closest<HTMLElement>('[data-ir-column]');
    // A finger on empty time scrolls the page. A tap there still makes an event, as a press with no drag.
    if (box === null) return;
    const count = this.#columns().length;
    const allday = Number(box.dataset['irColumn']) >= count;
    const column = Number(box.dataset['irColumn']) - (allday ? count : 0);
    const lane = this.#lanes(allday)[column]!;
    const { moment } = this.#under(event, allday, item === undefined ? Math.floor : Math.round);
    let what: Drag['what'] = 'make';
    if (item !== undefined) {
      const edge = target.closest('[data-ir-event]')!.getBoundingClientRect();
      const flat = allday || this.#view() !== 'time';
      const left = !flat ? edge.bottom - event.clientY : getComputedStyle(this).direction === 'rtl' ? event.clientX - edge.left : edge.right - event.clientX;
      what = left <= 8 ? 'resize' : 'move';
    }
    const start = item?.start ?? moment;
    const end = item?.end ?? moment + lane.step;
    this.#drag = { what, item, pointer: event.pointerId, start, end, grabbed: moment, column, allday, now: { start, end, column }, moved: false };
    const move = (moved: PointerEvent): void => this.#dragged(moved, event);
    const up = (done: PointerEvent): void => this.#finish(done.type === 'pointerup', done, event);
    const escape = (key: KeyboardEvent): void => void (key.key === 'Escape' && this.#finish(false));
    this.#end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', escape);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('keydown', escape);
  }

  #end: (() => void) | undefined;

  #dragged(event: PointerEvent, first: PointerEvent): void {
    const drag = this.#drag;
    if (drag === undefined || event.pointerId !== drag.pointer) return;
    // A press that trembles is still a press.
    if (!drag.moved && Math.hypot(event.clientX - first.clientX, event.clientY - first.clientY) < 4) return;
    if (drag.what === 'make' && first.pointerType === 'touch') return;
    drag.moved = true;
    event.preventDefault();
    const columns = this.#lanes(drag.allday);
    const { column, moment } = this.#under(event, drag.allday, drag.what === 'make' ? Math.floor : Math.round);
    const lane = columns[drag.what === 'move' ? column : drag.column]!;
    const step = lane.step;
    const by = moment - drag.grabbed;
    if (drag.what === 'move') {
      const length = drag.end - drag.start;
      let start = drag.start + by;
      // In the time grid an event stays inside the hours of the day it lands on.
      if (step !== DAY) start = clamp(start, lane.base + lane.from, lane.base + Math.max(lane.to - length, lane.from));
      drag.now = { start, end: start + length, column };
    } else if (drag.what === 'resize') {
      const end = step === DAY ? Math.max(drag.end + by, drag.item?.allday === true ? floorDay(drag.start) : drag.start) : clamp(moment, drag.start + step, lane.base + lane.to);
      drag.now = { start: drag.start, end, column: drag.column };
    } else drag.now = { start: Math.min(drag.start, moment), end: Math.min(Math.max(drag.start + step, moment + step), lane.base + lane.to), column: drag.column };
    // The event follows the pointer. The page is told once, when it is let go.
    if (drag.item !== undefined) {
      const resource = drag.what === 'move' ? columns[column]!.resource || drag.item.resource : drag.item.resource;
      this.#changed.set(drag.item.id, { start: drag.now.start, end: drag.now.end, resource });
    }
    this.#paintGrid(this.getAttribute('label') ?? '');
  }

  #finish(done: boolean, event?: PointerEvent, first?: PointerEvent): void {
    const drag = this.#drag;
    if (drag === undefined || (event !== undefined && event.pointerId !== drag.pointer)) return;
    this.#end?.();
    this.#drag = undefined;
    const before = drag.item;
    if (before !== undefined) {
      const next = this.#changed.get(before.id);
      if (!drag.moved) return;
      this.#swallow();
      if (done && next !== undefined && (next.start !== before.start || next.end !== before.end || next.resource !== before.resource)) {
        this.raise('move', { id: before.id, start: writeMoment(next.start), end: writeMoment(next.end), resource: next.resource });
        if (drag.what === 'move') this.#follow(before.id, next.start - before.start);
      } else this.#changed.set(before.id, { start: before.start, end: before.end, resource: before.resource });
    } else if (done && first !== undefined) {
      const column = this.#lanes(drag.allday)[drag.column];
      if (column !== undefined) {
        const start = drag.now.start - column.base;
        const tap = !drag.moved;
        this.#make(column, start, tap ? Math.min(start + Math.max(60, column.step), column.to) : drag.now.end - column.base);
      }
    }
    this.#paintGrid(this.getAttribute('label') ?? '');
  }

  /** The click a browser makes after a drag is not a press. */
  #swallow(): void {
    const stop = (click: Event): void => click.stopPropagation();
    this.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => this.removeEventListener('click', stop, { capture: true }), 0);
  }
}

reflect(IrSchedule);
