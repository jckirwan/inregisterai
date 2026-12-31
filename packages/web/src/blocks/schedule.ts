import { IrBlock, reflect } from './base.ts';
import { listOf, type Row } from './plot-data.ts';
import { DAY, lanesOf, readMoment, writeMoment } from './schedule-time.ts';

const STEPS = { quarter: 15, half: 30, hour: 60 } as const;
const MOVES = ['earlier', 'later', 'back', 'forward', 'shorter', 'longer'] as const;
type Move = (typeof MOVES)[number];

interface Item {
  readonly id: string;
  readonly title: string;
  start: number;
  end: number;
  resource: string;
  readonly colour: number;
}

/** A column of the grid: one day, or one resource on one day. */
interface Column {
  readonly day: number;
  readonly resource: string;
  readonly name: string;
}

interface Drag {
  readonly what: 'move' | 'resize' | 'make';
  readonly item: Item | undefined;
  readonly pointer: number;
  readonly start: number;
  readonly end: number;
  readonly column: number;
  /** Where in the event the pointer took hold, in minutes. */
  readonly held: number;
  now: { start: number; end: number; column: number };
  moved: boolean;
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
 */
export class IrSchedule extends IrBlock {
  static readonly observedAttributes = ['label', 'events', 'start', 'days', 'resources', 'from', 'to', 'step', 'edit', 'hint', 'tint'] as const;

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

  /** The head and the grid, by their mark: the same two elements from draw to draw. */
  #own = new Map<string, HTMLElement>();

  #slotted(): HTMLElement[] {
    return Array.from(this.querySelectorAll<HTMLElement>(':scope > [data-ir-slot]'));
  }

  disconnectedCallback(): void {
    this.#end?.();
    this.#drag = undefined;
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
    if (server && !this.events && this.querySelector('[data-ir-event][role="button"]') !== null) return;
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
    const focus = this.contains(document.activeElement) ? (document.activeElement as HTMLElement) : undefined;
    const slots = this.querySelector(':scope > [data-ir-slot]');
    for (const made of [...drawn.children] as HTMLElement[]) {
      const mark = made.dataset['irPart']!;
      const old = there.find(part => part.dataset['irPart'] === mark);
      const keep = old?.isEqualNode(made) === true ? old : made;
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

  #columns(): readonly Column[] {
    const first = Math.floor((readMoment(this.getAttribute('start') ?? '') ?? Date.now() / 60_000) / DAY) * DAY;
    const resources = listOf(this.resources).filter(one => typeof one['id'] === 'string');
    const day = new Intl.DateTimeFormat(this.locale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
    if (resources.length > 0) return resources.map(one => ({ day: first, resource: one['id'] as string, name: typeof one['name'] === 'string' ? one['name'] : (one['id'] as string) }));
    const days = Math.min(Math.max(Math.floor(this.count('days') ?? 1), 1), 7);
    return Array.from({ length: days }, (_, at) => ({ day: first + at * DAY, resource: '', name: day.format((first + at * DAY) * 60_000) }));
  }

  #items(): readonly Item[] {
    return listOf(this.events).flatMap((one: Row, index) => {
      const id = typeof one['id'] === 'string' || typeof one['id'] === 'number' ? String(one['id']) : String(index);
      const changed = this.#changed.get(id);
      const start = changed?.start ?? readMoment(one['start']);
      if (start === undefined) return [];
      const end = changed?.end ?? readMoment(one['end']) ?? start + 60;
      const fill = /^data-([1-8])$/.exec(typeof one['fill'] === 'string' ? one['fill'] : '');
      return [{ id, title: typeof one['title'] === 'string' ? one['title'] : '', start, end: Math.max(end, start), resource: changed?.resource ?? (typeof one['resource'] === 'string' ? one['resource'] : ''), colour: fill === null ? 1 : Number(fill[1]) }];
    });
  }

  #time(minutes: number): string {
    return new Intl.DateTimeFormat(this.locale(), { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(minutes * 60_000);
  }

  /** What a screen reader says for a stretch of time in a column: what is seen first, so a person can say it to press it. */
  #said(column: Column | undefined, start: number, end: number, title = ''): string {
    return `${title === '' ? '' : `${title} `}${this.#time(start)} – ${this.#time(end)}, ${column?.name ?? ''}`;
  }

  /** The head, the columns and the events. Every part is kept from draw to draw, so focus stays where it was. */
  #paintGrid(label: string, root: HTMLElement = this): void {
    const columns = this.#columns();
    const [from, to] = this.#hours();
    const step = this.#minutes();
    const edit = this.flag('edit');
    const part = <K extends keyof HTMLElementTagNameMap>(parent: Element, tag: K, mark: string): HTMLElementTagNameMap[K] => {
      let found = parent.querySelector<HTMLElement>(`:scope > [data-ir-part="${mark}"]`);
      if (found === null) {
        found = (parent === this ? this.#own.get(mark) : undefined) ?? document.createElement(tag);
        if (parent === this) this.#own.set(mark, found);
        found.dataset['irPart'] = mark;
        // The head and the grid stand before the buttons the page put in the slots.
        parent.insertBefore(found, parent === this ? (this.querySelector(':scope > [data-ir-slot]') ?? null) : null);
      }
      return found as HTMLElementTagNameMap[K];
    };
    const head = part(root, 'div', 'head');
    head.className = 'ir:flex ir:w-full ir:gap-ir-1';
    head.setAttribute('aria-hidden', 'true');
    this.fillWith(head, ['', ...columns.map(column => column.name)].map((name, at) => {
      const cell = document.createElement('div');
      cell.className = at === 0 ? 'ir:shrink-0' : 'ir:min-w-0 ir:text-center ir:ir-clamp-1';
      cell.style.setProperty(at === 0 ? 'inline-size' : 'flex', at === 0 ? '4.5em' : '1 1 0');
      if (name !== '') cell.textContent = name;
      return cell;
    }));
    const body = part(root, 'div', 'body');
    body.className = 'ir:flex ir:w-full ir:gap-ir-1';
    body.setAttribute('role', 'application');
    body.setAttribute('aria-label', label);
    body.style.setProperty('block-size', `calc(var(--tap-compact) * ${(to - from) / step})`);
    const scale = part(body, 'div', 'scale');
    scale.setAttribute('aria-hidden', 'true');
    scale.className = 'ir:relative ir:shrink-0 ir:text-ir-muted';
    scale.style.setProperty('inline-size', '4.5em');
    const percent = (minutes: number): string => `${Math.round(((minutes - from) / (to - from)) * 10_000) / 100}%`;
    this.fillWith(scale, Array.from({ length: (to - from) / 60 }, (_, at) => {
      const hour = document.createElement('div');
      hour.className = 'ir:absolute ir:whitespace-nowrap';
      hour.style.setProperty('top', percent(from + at * 60));
      hour.textContent = this.#time(from + at * 60);
      return hour;
    }));
    const items = this.#items();
    const focus = this.contains(document.activeElement) ? (document.activeElement as HTMLElement) : undefined;
    body.querySelectorAll(':scope > [data-ir-column]').forEach((one, at) => at >= columns.length && one.remove());
    columns.forEach((column, at) => {
      let box = body.querySelector<HTMLDivElement>(`:scope > [data-ir-column="${at}"]`);
      if (box === null) {
        box = document.createElement('div');
        box.dataset['irColumn'] = String(at);
        body.append(box);
      }
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', column.name);
      box.className = 'ir:relative ir:min-w-0 ir:border-solid ir:border-(length:--rule-width) ir:border-ir-line';
      box.style.setProperty('flex', '1 1 0');
      // A line for each hour, drawn by the box itself.
      box.style.setProperty('background', `repeating-linear-gradient(var(--color-line) 0 var(--rule-width), transparent var(--rule-width) calc(var(--tap-compact) * ${60 / step}))`);
      box.style.setProperty('cursor', edit ? 'cell' : 'auto');
      const day = column.day;
      const shown = items
        .filter(item => (column.resource === '' || item.resource === column.resource) && item.start < day + to && Math.max(item.end, item.start + step) > day + from)
        .sort((a, b) => a.start - b.start || b.end - a.end || a.id.localeCompare(b.id));
      // At least one step tall, also where the first or last hour shown cuts it, so there is always enough of it to press (0029).
      const spans = shown.map(item => {
        const start = Math.max(Math.min(item.start, day + to - step), day + from);
        return { start, end: Math.min(Math.max(item.end, start + step), day + to) };
      });
      const lanes = lanesOf(spans);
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
        const { lane, lanes: wide } = lanes[index]!;
        const span = spans[index]!;
        tile.className = EVENT;
        tile.setAttribute('aria-label', this.#said(column, item.start - day, item.end - day, item.title));
        this.#hinted(tile);
        const style = tile.style;
        style.setProperty('top', percent(span.start - day));
        style.setProperty('block-size', `${Math.round(((span.end - span.start) / (to - from)) * 10_000) / 100}%`);
        style.setProperty('inset-inline-start', `${Math.round((lane / wide) * 10_000) / 100}%`);
        style.setProperty('inline-size', `${Math.round(10_000 / wide) / 100}%`);
        // A tint is the data colour's wash, with that colour as its edge so the event is still seen on the grid.
        const tint = this.flag('tint');
        const paint = tint ? `--wash-data-${item.colour}` : `--data-${item.colour}`;
        style.setProperty('background', `var(${paint})`);
        style.setProperty('color', `var(${paint}-text)`);
        style.setProperty('border-color', tint ? `var(${paint}-edge)` : 'var(--color-surface)');
        // A finger on an event that can be moved moves it. Elsewhere it scrolls the page as ever.
        style.setProperty('touch-action', edit ? 'none' : 'auto');
        this.setText(tile.children[0] as HTMLElement, item.title);
        this.setText(tile.children[1] as HTMLElement, `${this.#time(item.start)} – ${this.#time(item.end)}`);
        return tile;
      });
      box.querySelectorAll<HTMLElement>(':scope > [data-ir-event]').forEach(one => !tiles.includes(one as HTMLDivElement) && one.remove());
      // The events are kept in the order they happen. One already in its place is not moved, so it keeps the focus.
      tiles.forEach((tile, index) => box.children[index] !== tile && box.insertBefore(tile, box.children[index] ?? null));
    });
    this.#paintCursor(body, columns, percent);
    this.#roam(root);
    this.#showTools();
    if (root !== this) return;
    if (focus !== undefined && focus.isConnected === false) this.#refocus(focus);
    else if (focus !== undefined && document.activeElement !== focus) focus.focus({ preventScroll: true });
  }

  /** An event that went to another column is a new button there: the focus follows it. */
  #refocus(gone: HTMLElement): void {
    const id = gone.dataset['irEvent'];
    if (id !== undefined) this.querySelector<HTMLElement>(`[data-ir-event="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  }

  #hinted(element: HTMLElement): void {
    const hint = this.flag('edit') ? this.getAttribute('hint') : null;
    if (hint) element.setAttribute('aria-description', hint);
    else element.removeAttribute('aria-description');
  }

  /** A free time to make an event from, reached with End, shown while it has the focus and drawn while a drag makes one. */
  #paintCursor(body: HTMLElement, columns: readonly Column[], percent: (minutes: number) => string): void {
    let cursor = body.querySelector<HTMLDivElement>('[data-ir-cursor]');
    if (!this.flag('edit') || columns.length === 0) {
      cursor?.remove();
      return;
    }
    const [from, to] = this.#hours();
    const step = this.#minutes();
    const drag = this.#drag?.what === 'make' && this.#drag.moved ? this.#drag.now : undefined;
    const at = Math.min(drag?.column ?? this.#cursor.column, columns.length - 1);
    const start = drag?.start ?? Math.min(Math.max(this.#cursor.start < 0 ? from : this.#cursor.start, from), to - step);
    const end = drag?.end ?? Math.min(start + this.#cursor.length, to);
    const box = body.querySelector(`:scope > [data-ir-column="${at}"]`)!;
    if (cursor === null) {
      cursor = document.createElement('div');
      cursor.setAttribute('role', 'button');
      cursor.dataset['irCursor'] = '';
    }
    if (cursor.parentNode !== box) box.append(cursor);
    cursor.className = 'ir:absolute ir:ir-focus ir:rounded-ir-control ir:border-solid ir:border-(length:--rule-width) ir:pointer-events-none ir:w-full ir:text-center ir:text-ir-ink ir:bg-ir-surface';
    cursor.setAttribute('aria-label', this.#said(columns[at], start, end));
    this.#hinted(cursor);
    cursor.style.setProperty('top', percent(start));
    cursor.style.setProperty('block-size', `${Math.round(((end - start) / (to - from)) * 10_000) / 100}%`);
    cursor.style.setProperty('opacity', drag !== undefined || document.activeElement === cursor ? '0.9' : '0');
    this.setText(cursor, `${this.#time(start)} – ${this.#time(end)}`);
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
    const at = columns.findIndex(column => (column.resource === '' ? Math.floor(item.start / DAY) * DAY === column.day : column.resource === item.resource));
    return Math.max(at, 0);
  }

  /** Where an event would be after one move, kept inside the hours and columns shown. */
  #after(item: Item, move: Move): { start: number; end: number; resource: string } {
    const columns = this.#columns();
    const step = this.#minutes();
    const [from, to] = this.#hours();
    let { start, end, resource } = item;
    const day = Math.floor(start / DAY) * DAY;
    const length = end - start;
    if (move === 'earlier' || move === 'later') {
      start = Math.min(Math.max(start + (move === 'later' ? step : -step), day + from), day + Math.max(to - length, from));
      end = start + length;
    } else if (move === 'shorter' || move === 'longer') {
      end = Math.min(Math.max(end + (move === 'longer' ? step : -step), start + step), day + to);
    } else {
      const at = Math.min(Math.max(this.#columnOf(item, columns) + (move === 'forward' ? 1 : -1), 0), columns.length - 1);
      const column = columns[at]!;
      resource = column.resource === '' ? resource : column.resource;
      start = column.day + (start - day);
      end = start + length;
    }
    return { start, end, resource };
  }

  /** Draws the change at once and tells the page, when something did change. */
  #commit(item: Item, next: { start: number; end: number; resource: string }): void {
    if (next.start === item.start && next.end === item.end && next.resource === item.resource) return;
    this.#changed.set(item.id, next);
    this.#stop = item.id;
    this.#paintGrid(this.getAttribute('label') ?? '');
    this.raise('move', { id: item.id, start: writeMoment(next.start), end: writeMoment(next.end), resource: next.resource });
  }

  #make(column: Column, start: number, end: number): void {
    this.raise('make', { start: writeMoment(column.day + start), end: writeMoment(column.day + end), resource: column.resource });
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
      const start = this.#cursor.start < 0 ? this.#hours()[0] : this.#cursor.start;
      if (column !== undefined) this.#make(column, start, Math.min(start + this.#cursor.length, this.#hours()[1]));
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
    if (item !== undefined) {
      if (event.altKey) {
        if (!this.flag('edit') || (event.shiftKey && down === 0)) return;
        this.#commit(item, this.#after(item, across !== 0 ? (across > 0 ? 'forward' : 'back') : event.shiftKey ? (down > 0 ? 'longer' : 'shorter') : down > 0 ? 'later' : 'earlier'));
        return;
      }
      const at = tiles.indexOf(target.closest<HTMLElement>('[data-ir-event]')!);
      if (down !== 0) return this.#focusOn(tiles[at + down]);
      const column = Number(target.closest<HTMLElement>('[data-ir-column]')!.dataset['irColumn']);
      // The nearest column that way with an event in it.
      for (let next = column + across; next >= 0 && next < this.#columns().length; next += across) {
        const found = this.querySelector<HTMLElement>(`[data-ir-column="${next}"] > [data-ir-event]`);
        if (found !== null) return this.#focusOn(found);
      }
      return;
    }
    const [from, to] = this.#hours();
    const step = this.#minutes();
    const cursor = this.#cursor;
    if (cursor.start < 0) cursor.start = from;
    if (event.shiftKey) cursor.length = Math.min(Math.max(cursor.length + down * step, step), to - cursor.start);
    else cursor.start = Math.min(Math.max(cursor.start + down * step, from), to - step);
    cursor.column = Math.min(Math.max(cursor.column + across, 0), this.#columns().length - 1);
    this.#stop = '';
    this.#paintGrid(this.getAttribute('label') ?? '');
    this.#focusOn(this.querySelector<HTMLElement>('[data-ir-cursor]'));
  }

  /** The column and the minute under a pointer, to the nearest step. */
  #under(event: PointerEvent, round: (value: number) => number): { column: number; minute: number } {
    const boxes = [...this.querySelectorAll<HTMLElement>('[data-ir-column]')];
    const [from, to] = this.#hours();
    const step = this.#minutes();
    const inside = boxes.findIndex(box => {
      const edge = box.getBoundingClientRect();
      return event.clientX >= edge.left && event.clientX < edge.right;
    });
    const column = inside >= 0 ? inside : (this.#drag?.now.column ?? 0);
    const edge = boxes[column]!.getBoundingClientRect();
    const share = (event.clientY - edge.top) / (edge.height || 1);
    return { column, minute: from + Math.min(Math.max(round((share * (to - from)) / step) * step, 0), to - from) };
  }

  #grab(event: PointerEvent): void {
    if (!this.flag('edit') || event.button !== 0 || this.#drag !== undefined) return;
    const target = event.target as HTMLElement;
    const item = this.#item(target);
    const box = target.closest<HTMLElement>('[data-ir-column]');
    // A finger on empty time scrolls the page. A tap there still makes an event, as a press with no drag.
    if (box === null) return;
    const columns = this.#columns();
    const column = Number(box.dataset['irColumn']);
    const day = columns[column]!.day;
    const { minute } = this.#under(event, item === undefined ? Math.floor : Math.round);
    const bottom = item === undefined ? 0 : target.closest('[data-ir-event]')!.getBoundingClientRect().bottom;
    const what = item === undefined ? 'make' : bottom - event.clientY <= 8 ? 'resize' : 'move';
    const start = item === undefined ? minute : item.start - day;
    const end = item === undefined ? minute + this.#minutes() : item.end - day;
    this.#drag = { what, item, pointer: event.pointerId, start, end, column, held: minute - start, now: { start, end, column }, moved: false };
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
    const [from, to] = this.#hours();
    const step = this.#minutes();
    const { column, minute } = this.#under(event, drag.what === 'make' ? Math.floor : Math.round);
    if (drag.what === 'move') {
      const length = drag.end - drag.start;
      const start = Math.min(Math.max(minute - drag.held, from), Math.max(to - length, from));
      drag.now = { start, end: start + length, column };
    } else if (drag.what === 'resize') drag.now = { start: drag.start, end: Math.min(Math.max(minute, drag.start + step), to), column: drag.column };
    else drag.now = { start: Math.min(drag.start, minute), end: Math.min(Math.max(drag.start + step, minute + step), to), column: drag.column };
    if (drag.item === undefined) this.#paintGrid(this.getAttribute('label') ?? '');
    else {
      // The event follows the pointer. The page is told once, when it is let go.
      const columns = this.#columns();
      const day = columns[drag.now.column]!.day;
      this.#changed.set(drag.item.id, { start: day + drag.now.start, end: day + drag.now.end, resource: columns[drag.now.column]!.resource || drag.item.resource });
      this.#paintGrid(this.getAttribute('label') ?? '');
    }
  }

  #finish(done: boolean, event?: PointerEvent, first?: PointerEvent): void {
    const drag = this.#drag;
    if (drag === undefined || (event !== undefined && event.pointerId !== drag.pointer)) return;
    this.#end?.();
    this.#drag = undefined;
    const columns = this.#columns();
    const before = drag.item;
    if (before !== undefined) {
      const next = this.#changed.get(before.id);
      if (!drag.moved) return;
      this.#swallow();
      if (done && next !== undefined && (next.start !== before.start || next.end !== before.end || next.resource !== before.resource)) {
        this.raise('move', { id: before.id, start: writeMoment(next.start), end: writeMoment(next.end), resource: next.resource });
      } else this.#changed.set(before.id, { start: before.start, end: before.end, resource: before.resource });
    } else if (done && first !== undefined) {
      const column = columns[drag.column];
      if (column !== undefined) {
        const tap = !drag.moved;
        this.#make(column, drag.now.start, tap ? Math.min(drag.now.start + 60, this.#hours()[1]) : drag.now.end);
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
