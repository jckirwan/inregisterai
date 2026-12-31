import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { listOf, numberIn, seriesOf } from './plot-data.ts';
import type { Row, Series } from './plot-data.ts';
import { axes, cells, colourOf, dashes, filled, marker, patterns, slices } from './plot-draw.ts';
import type { Drawing, PlotGiven } from './plot-draw.ts';
import { paint, shape } from './svg.ts';
import { formatWith, type Settings } from '../format.ts';
import { toText } from '../server/to-text.ts';

const LOOKS = ['axes', 'pie', 'donut', 'cells'] as const;
const XKINDS = ['words', 'number', 'date', 'month'] as const;
const NAMES = ['nameone', 'nametwo', 'namethree', 'namefour', 'namefive', 'namesix', 'nameseven', 'nameeight'] as const;
const LINES = ['lineone', 'linetwo', 'linethree', 'linefour'] as const;

interface Kept {
  drawing: Drawing | undefined;
  /** The row the note is about, or -1 with no note. */
  at: number;
  notes: readonly string[];
  width: number;
  height: number;
}

/** One watcher of sizes for every plot of a page. */
let sizes: ResizeObserver | undefined;

/**
 * Whether the browser itself will say how large a box is, just before it paints. Then the drawing waits for that: asking for
 * the size any sooner has the whole page laid out in the middle of a draw. A server and a stand-in for a browser never say.
 */
const willMeasure = (): boolean => toText.now === 0 && typeof ResizeObserver === 'function' && Function.prototype.toString.call(ResizeObserver).includes('[native code]');

/**
 * `ir-plot`: figures drawn as bars, lines, areas and points on one or two axes, as the slices of a whole, or as a grid of
 * cells (0180, 0181). Props: `rows`, `x`, `series`, `lines`, `look`, `across`, `bare`, `xkind`, `kind`, `currency`, `endkind`,
 * `endcurrency`, `min`, `max`, `minheight`. Text slots: `label` (required), `nameone` to `nameeight`, `lineone` to `linefour`, `xname`,
 * `middle`.
 *
 * It draws one `<svg>`, which a screen reader passes over, beside a table of the same figures, which is not seen. The drawing
 * is one stop of the Tab key: the arrow keys go through the rows, and a note says each row's figures, as it does under a
 * pointer. Series are told apart by pattern, dashes and shape as well as by colour. With no label nothing is drawn.
 */
export class IrPlot extends IrBlock {
  static readonly observedAttributes = ['label', 'rows', 'x', 'series', 'lines', 'look', 'across', 'bare', 'xkind', 'kind', 'currency', 'endkind', 'endcurrency', 'min', 'max', 'minheight', ...NAMES, ...LINES, 'xname', 'middle', 'size'] as const;

  declare label: string;
  declare rows: unknown;
  declare x: string;
  declare series: unknown;
  declare lines: unknown;
  declare look: string;
  declare across: string;
  declare bare: string;
  declare xkind: string;
  declare kind: string;
  declare currency: string;
  declare endkind: string;
  declare endcurrency: string;
  declare min: string;
  declare max: string;
  declare minheight: string;
  declare xname: string;
  declare middle: string;

  #kept: Kept = { drawing: undefined, at: -1, notes: [], width: 0, height: 0 };
  #box: HTMLDivElement | undefined;
  /** The names the drawing was made for, kept for a redraw when its size changes. */
  #draw: (() => void) | undefined;
  /** The figures changed since the drawing was made, so it is made again whatever the size. */
  #due = false;

  disconnectedCallback(): void {
    if (this.#box !== undefined) sizes?.unobserve(this.#box);
  }

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    // The size of the legend's and the axes' words is small unless a step of the size scale is named (0206).
    this.paint(`ir:flex ir:flex-col ir:gap-ir-2 ir:min-w-0 ir:font-ir-body ${this.looks(['size']) || 'ir:text-ir-size-small'} ir:text-ir-ink`);
    // What a server drew: rows and series are handed over, and are not in the HTML, so one with figures is left as it is until they come.
    const server = this.#box === undefined ? (this.firstElementChild as HTMLElement | null) : null;
    if (server !== null && (!this.rows || !this.series) && this.querySelector(':scope table > tbody > tr') !== null) return;
    // Over what a server drew, the whole plot is drawn off the page first, and only put there when the two differ (0170).
    const into: HTMLElement = server === null ? this : document.createElement('div');
    if (server !== null) this.#id = /^(.*ir-plot-\d+)-/.exec(server.querySelector('pattern')?.id ?? this.querySelector(':scope > ul pattern')?.id ?? '')?.[1];
    const box = this.#frame(into);
    const look = this.choice('look', LOOKS, 'axes');
    const rows = listOf(this.rows);
    const series = seriesOf(this.series);
    const bare = this.flag('bare');
    const names = series.map((_, index) => this.getAttribute(NAMES[index] as string) ?? '');
    const xkind = this.choice('xkind', XKINDS, 'words');
    const labels = rows.map(row => this.#labelOf(row, xkind));
    const lines = listOf(this.lines)
      .slice(0, 4)
      .flatMap((line, index) => {
        const at = numberIn(line, 'at');
        return at === undefined ? [] : [{ at, axis: line['axis'] === 'end' ? ('end' as const) : ('start' as const), name: this.getAttribute(LINES[index] as string) ?? '' }];
      });
    box.setAttribute('aria-label', label);
    box.style.setProperty('block-size', `var(--media-height-${this.scaleStep('minheight', bare ? 'short' : 'regular')})`);
    if (bare) box.style.setProperty('block-size', 'var(--tap-roomy)');
    const whole = look === 'pie' || look === 'donut';
    this.#kept.notes = rows.map((row, at) => this.#note(row, labels[at] as string, series, names, whole ? rows : undefined));
    const told = { rows, series, labels, names, lines, look, bare, xkind };
    this.#id ??= nextId('ir-plot');
    const waits = willMeasure();
    if (!waits) this.#paintDrawing(box, told, server ?? box);
    this.#legend(into, bare ? [] : whole ? labels : names, whole ? rows.map((_, at) => ((at % 8) + 1)) : series.map(one => one.colour), whole || look === 'cells' ? undefined : series);
    this.#table(into, label, rows, series, names, labels, lines);
    if (!waits || this.#kept.drawing === undefined) this.#show(this.#kept.at, false);
    if (server !== null) this.#take(into, server);
    const kept = this.#box!;
    // A box put in place of the server's may be of another size than what was measured.
    if (!waits && server !== null && kept !== server) this.#paintDrawing(kept, told);
    this.#due = waits;
    this.#draw = () => {
      this.#paintDrawing(kept, told);
      if (this.#due) this.#show(this.#kept.at, false);
      this.#due = false;
    };
    if (typeof ResizeObserver !== 'undefined') this.#watch(kept);
  }

  /**
   * Keeps each part a server drew that is just what was drawn now, and puts the new one where it is not, with the focus. The
   * drawing is looked at apart from its box, since a box of another width has another drawing and nothing else changed.
   */
  #take(drawn: HTMLElement, server: HTMLElement): void {
    const made = [...drawn.childNodes] as HTMLElement[];
    const box = made[0] as HTMLDivElement;
    const svg = box.querySelector(':scope > svg');
    const old = server.querySelector(':scope > svg');
    if (svg === null) {
      // The drawing comes once the box is measured, and takes the place of this one unless it is the same.
      const rest = [...server.childNodes].filter(node => node !== old);
      const settings = server.getAttributeNames();
      const same = settings.length === box.getAttributeNames().length && settings.every(name => server.getAttribute(name) === box.getAttribute(name));
      if (same && rest.length === box.childNodes.length && rest.every((node, at) => node.isEqualNode(box.childNodes[at]!))) made[0] = server as HTMLDivElement;
    } else if (old !== null && !old.isEqualNode(svg)) {
      // The two boxes are compared without their drawings, and the one kept takes the new one.
      old.remove();
      svg.remove();
      const same = server.isEqualNode(box);
      (same ? server : box).prepend(svg);
      if (same) made[0] = server as HTMLDivElement;
    } else if (server.isEqualNode(box)) made[0] = server as HTMLDivElement;
    const focused = document.activeElement === server;
    made.forEach((node, at) => {
      const there = this.childNodes[at];
      if (there === undefined) this.append(node);
      else if (there !== node && !there.isEqualNode(node)) there.replaceWith(node);
    });
    while (this.childNodes.length > made.length) this.lastChild!.remove();
    if (this.firstChild === server) {
      this.#box = server as HTMLDivElement;
      this.#listen(this.#box);
      return;
    }
    if (focused) this.#box!.focus({ preventScroll: true });
  }

  /** The box a person moves into, and the note in it. Made once, and kept. */
  #frame(into: HTMLElement): HTMLDivElement {
    if (this.#box !== undefined) {
      if (this.#box.parentNode !== this) this.replaceChildren(this.#box);
      return this.#box;
    }
    const box = document.createElement('div');
    box.setAttribute('role', 'application');
    box.tabIndex = 0;
    box.className = 'ir:relative ir:block ir:w-full ir:ir-focus ir:rounded-ir-control';
    const note = document.createElement('div');
    note.setAttribute('role', 'status');
    note.className = 'ir:absolute ir:whitespace-nowrap ir:bg-ir-surface ir:border-solid ir:border-(length:--rule-width) ir:border-ir-line ir:rounded-ir-control ir:p-ir-2';
    note.hidden = true;
    box.append(note);
    into.replaceChildren(box);
    this.#box = box;
    this.#listen(box);
    return box;
  }

  #listen(box: HTMLDivElement): void {
    box.addEventListener('keydown', event => this.#key(event));
    // A mouse that moves over, and a finger or a pen that taps. Nothing here is dragged.
    box.addEventListener('mousemove', event => this.#point(event));
    box.addEventListener('pointerdown', event => this.#point(event));
    box.addEventListener('mouseleave', () => !box.contains(document.activeElement) && this.#show(-1, false));
    box.addEventListener('blur', () => this.#show(-1, false));
  }

  /** Draws when the box is first measured, and again when it takes another size. Watched anew, a box is measured again. */
  #watch(box: HTMLDivElement): void {
    sizes ??= new ResizeObserver(entries => {
      for (const entry of entries) {
        const plot = entry.target.parentElement as IrPlot | null;
        if (plot !== null && (plot.#due || plot.#kept.width !== entry.target.clientWidth || plot.#kept.height !== entry.target.clientHeight)) plot.#draw?.();
      }
    });
    if (this.#due) sizes.unobserve(box);
    sizes.observe(box);
  }

  #paintDrawing(box: HTMLDivElement, told: { rows: readonly Row[]; series: readonly Series[]; labels: readonly string[]; names: readonly string[]; lines: PlotGiven['lines']; look: (typeof LOOKS)[number]; bare: boolean; xkind: string }, sized: HTMLElement = box): void {
    // A server has no sizes: it draws at these, and the browser draws again at the box's own.
    const width = sized.clientWidth || 600;
    const height = sized.clientHeight || 300;
    const style = this.isConnected && typeof getComputedStyle === 'function' ? getComputedStyle(this) : undefined;
    // With no size there is no type to measure by either, so a page never laid out gets what a server draws.
    const laidOut = sized.clientWidth > 0;
    const given: PlotGiven = {
      width,
      height,
      em: (laidOut && Number.parseFloat(style?.fontSize ?? '')) || 14,
      rtl: (style?.direction ?? this.closest('[dir]')?.getAttribute('dir')) === 'rtl',
      id: this.#id!,
      rows: told.rows,
      series: told.series,
      labels: told.labels,
      names: told.names,
      x: this.getAttribute('x') ?? '',
      numberX: told.xkind === 'number',
      lines: told.lines,
      across: this.flag('across'),
      bare: told.bare,
      min: this.count('min'),
      max: this.count('max'),
      write: (value, axis) => this.#write(value, axis),
      writeX: value => this.#write(value, 'x'),
      middle: this.getAttribute('middle') ?? '',
    };
    const drawing = told.look === 'pie' || told.look === 'donut' ? slices(given, told.look === 'donut') : told.look === 'cells' ? cells(given) : axes(given);
    const svg = shape('svg', { viewBox: `0 0 ${width} ${height}`, width: '100%', height: '100%', fill: 'none', 'aria-hidden': 'true', focusable: 'false' });
    svg.setAttribute('class', 'ir:block ir:absolute ir:inset-0');
    // The drawing places its own words, so its direction is fixed. The browser still orders the letters of each.
    svg.style.setProperty('direction', 'ltr');
    svg.append(...drawing.parts);
    const old = box.querySelector(':scope > svg');
    if (old === null) box.prepend(svg);
    else if (!old.isEqualNode(svg)) old.replaceWith(svg);
    this.#kept = { ...this.#kept, drawing, width: sized.clientWidth, height: sized.clientHeight };
  }

  #id: string | undefined;

  /** A number as the axis, the note and the table write it. */
  #write(value: number, axis: 'start' | 'end' | 'x'): string {
    const [kindAt, currencyAt] = axis === 'end' && this.hasAttribute('endkind') ? ['endkind', 'endcurrency'] : ['kind', 'currency'];
    const kind = axis === 'x' ? 'number' : this.choice(kindAt as string, ['number', 'money', 'percent'] as const, 'number');
    const currency = this.getAttribute(currencyAt as string) ?? '';
    const settings: Settings = { kind: kind === 'money' && currency === '' ? 'number' : kind, ...(currency === '' ? {} : { currency }) };
    return formatWith(settings, value, {}, { locale: this.locale(), words: {} });
  }

  #labelOf(row: Row, xkind: (typeof XKINDS)[number]): string {
    const field = this.getAttribute('x') ?? '';
    const value = Object.hasOwn(row, field) ? row[field] : undefined;
    if (xkind === 'number') {
      const read = numberIn(row, field);
      return read === undefined ? '' : this.#write(read, 'x');
    }
    if (xkind === 'words') return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
    return formatWith({ kind: 'date', shows: xkind === 'month' ? 'month' : 'day-month', display: 'short' } as Settings, value, {}, { locale: this.locale(), words: {} });
  }

  /** One row's figure in one series, written out: a range as both its ends. */
  #figure(row: Row, one: Series): string {
    const value = numberIn(row, one.value);
    if (value === undefined) return '';
    const from = one.from === '' ? undefined : numberIn(row, one.from);
    const size = one.size === '' ? undefined : numberIn(row, one.size);
    return `${from === undefined ? '' : `${this.#write(from, one.axis)} – `}${this.#write(value, one.axis)}${size === undefined ? '' : ` (${this.#write(size, 'x')})`}`;
  }

  #note(row: Row, label: string, series: readonly Series[], names: readonly string[], whole: readonly Row[] | undefined): string {
    if (whole !== undefined) {
      const field = series[0]?.value ?? '';
      const total = whole.reduce((sum, one) => sum + Math.max(numberIn(one, field) ?? 0, 0), 0);
      const share = total === 0 ? 0 : Math.max(numberIn(row, field) ?? 0, 0) / total;
      return `${label}: ${series[0] === undefined ? '' : this.#figure(row, series[0])} (${formatWith({ kind: 'percent' }, share, {}, { locale: this.locale(), words: {} })})`;
    }
    const figures = series.flatMap((one, index) => {
      const figure = this.#figure(row, one);
      return figure === '' ? [] : [`${names[index] === '' ? '' : `${names[index]}: `}${figure}`];
    });
    return [label, ...figures].filter(part => part !== '').join(', ');
  }

  /** Says which colour, pattern and shape is which. A screen reader has the table's heads instead. */
  #legend(into: HTMLElement, names: readonly string[], colours: readonly number[], series: readonly Series[] | undefined): void {
    let list = into.querySelector<HTMLUListElement>(':scope > ul');
    if (names.every(name => name === '')) {
      list?.remove();
      return;
    }
    if (list === null) {
      list = document.createElement('ul');
      list.setAttribute('aria-hidden', 'true');
      list.className = 'ir:flex ir:flex-wrap ir:justify-center ir:gap-ir-2';
      this.#box?.after(list);
    }
    const id = `${this.#id}-key`;
    const items = names.map((name, index) => {
      const item = document.createElement('li');
      item.className = 'ir:inline-flex ir:items-center ir:gap-ir-1';
      const swatch = shape('svg', { viewBox: '-8 -8 16 16', fill: 'none', focusable: 'false' });
      swatch.style.setProperty('inline-size', '1em');
      swatch.style.setProperty('block-size', '1em');
      const colour = colours[index] as number;
      const kind = series?.[index]?.kind;
      if (kind === 'line') swatch.append(paint(shape('path', { d: 'M-8 0H8', 'stroke-width': 2, 'stroke-dasharray': dashes(index) }), 'none', colourOf(colour)), marker(index, colour, 0, 0));
      else if (kind === 'point') swatch.append(marker(index, colour, 0, 0, 1.4));
      else swatch.append(patterns(`${id}${index}`, index + 1), ...filled(() => shape('rect', { x: -7, y: -7, width: 14, height: 14, rx: 2 }), `${id}${index}`, index, colour));
      item.append(swatch, name);
      return item;
    });
    this.fillWith(list, items);
  }

  /** The same figures as a table, for a screen reader: a head for each series and a line for each row. */
  #table(into: HTMLElement, label: string, rows: readonly Row[], series: readonly Series[], names: readonly string[], labels: readonly string[], lines: PlotGiven['lines']): void {
    let holder = into.querySelector<HTMLDivElement>(':scope > div:not([role])');
    if (holder === null) {
      holder = document.createElement('div');
      holder.className = 'ir:sr-only';
      into.append(holder);
    }
    const table = document.createElement('table');
    const caption = document.createElement('caption');
    caption.textContent = label;
    const head = document.createElement('thead');
    const top = document.createElement('tr');
    for (const name of [this.getAttribute('xname') || label, ...names]) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = name;
      top.append(cell);
    }
    head.append(top);
    const body = document.createElement('tbody');
    const line = (first: string, rest: readonly string[]): void => {
      const tr = document.createElement('tr');
      const th = document.createElement('th');
      th.scope = 'row';
      th.textContent = first;
      tr.append(th);
      for (const text of rest) {
        const td = document.createElement('td');
        td.textContent = text;
        tr.append(td);
      }
      body.append(tr);
    };
    rows.forEach((row, at) => line(labels[at] as string, series.map(one => this.#figure(row, one))));
    for (const one of lines) if (one.name !== '') line(one.name, [this.#write(one.at, one.axis)]);
    table.append(caption, head, body);
    this.fillWith(holder, [table]);
  }

  /** Puts the note by a row, or takes it away. `spoken` says it is read out, as when the keys asked for it. */
  #show(at: number, spoken: boolean): void {
    const note = this.#box?.querySelector<HTMLElement>(':scope > [role="status"]');
    if (note === null || note === undefined) return;
    const spot = this.#kept.drawing?.spots[at];
    this.#kept.at = spot === undefined ? -1 : at;
    note.setAttribute('aria-live', spoken ? 'polite' : 'off');
    note.hidden = spot === undefined;
    this.setText(note, spot === undefined ? '' : (this.#kept.notes[at] as string));
    if (spot === undefined) return;
    // Over the mark, and turned to the other side of it past the middle, so it stays in the box.
    const width = this.#box!.clientWidth || 600;
    note.style.setProperty('left', `${Math.round(spot.x)}px`);
    note.style.setProperty('top', `${Math.round(spot.y)}px`);
    note.style.setProperty('translate', `${spot.x > width / 2 ? '-100%' : '0'} ${spot.y > 40 ? '-100%' : '0'}`);
  }

  #point(event: MouseEvent): void {
    const box = this.#box!;
    // Over the note itself, the note stays: it can be pointed at and read.
    if ((event.target as Element).closest('[role="status"]') !== null) return;
    const edge = box.getBoundingClientRect();
    const at = this.#kept.drawing?.nearest(event.clientX - edge.left, event.clientY - edge.top);
    if (at !== undefined) this.#show(at, false);
  }

  #key(event: KeyboardEvent): void {
    const last = (this.#kept.drawing?.spots.length ?? 0) - 1;
    if (last < 0) return;
    const rtl = getComputedStyle(this).direction === 'rtl';
    const on = this.flag('across') ? ['ArrowDown', rtl ? 'ArrowLeft' : 'ArrowRight'] : [rtl ? 'ArrowLeft' : 'ArrowRight', 'ArrowDown'];
    const back = this.flag('across') ? ['ArrowUp', rtl ? 'ArrowRight' : 'ArrowLeft'] : [rtl ? 'ArrowRight' : 'ArrowLeft', 'ArrowUp'];
    const at = this.#kept.at;
    const next = on.includes(event.key) ? (at < 0 ? 0 : Math.min(at + 1, last)) : back.includes(event.key) ? (at < 0 ? last : Math.max(at - 1, 0)) : event.key === 'Home' ? 0 : event.key === 'End' ? last : event.key === 'Escape' && at >= 0 ? -1 : undefined;
    if (next === undefined) return;
    event.preventDefault();
    if (event.key === 'Escape') event.stopPropagation();
    this.#show(next, true);
  }
}

reflect(IrPlot);
