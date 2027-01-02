import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { BANDS, bandsOf, branches, listOf, numberIn, placeOf, seriesOf } from './plot-data.ts';
import type { Branch, Row, Series } from './plot-data.ts';
import { axes, CELL_EMS, cells, colourOf, dashOf, filled, marker, patterns, slices } from './plot-draw.ts';
import type { Drawing, PlotGiven, RefLine } from './plot-draw.ts';
import { held, loadLooks } from './plot-looks.ts';
import { focusedIn } from './root.ts';
import { paint, shape } from './svg.ts';
import { formatWith, type Settings } from '../format.ts';
import { toText } from '../server/to-text.ts';

const LOOKS = ['axes', 'pie', 'donut', 'cells', 'radar', 'radial', 'funnel', 'pyramid', 'tree', 'waffle', 'map', 'flows', 'sunburst'] as const;
/** The looks whose drawing is loaded when first asked for. */
const LOADED: readonly string[] = ['radar', 'radial', 'funnel', 'pyramid', 'tree', 'waffle', 'map', 'flows', 'sunburst'];
/** The looks where each row is a part of the first series, so the key names the rows. */
const PARTS: readonly string[] = ['pie', 'donut', 'funnel', 'pyramid', 'tree', 'waffle', 'sunburst'];
/** The parts whose note also says each one's share of the whole. */
const SHARED_OUT: readonly string[] = ['pie', 'donut', 'pyramid', 'tree', 'waffle', 'sunburst'];
/** The settings of a plot that only say how it is drawn, read off its attributes. */
const SETTINGS = ['keyplace', 'keyalign', 'nokey', 'note', 'follow', 'xmin', 'xmax', 'barwidth', 'round', 'grid', 'axes', 'scale', 'endscale', 'values', 'valueplace', 'shown', 'turnlabels', 'cellsize', 'cellgap', 'shade', 'shape', 'projection', 'source', 'target', 'within', 'zoom', 'maxwidth', 'xtitle', 'ytitle', 'thickness', 'columntop', 'barfill', 'rowheight', 'axisline', 'griddash', 'flush'] as const;
/** The buttons a plot that can be zoomed takes, by the slot each is put in. */
const TOOLS = ['zoomin', 'zoomout', 'earlier', 'later'] as const;
type Tool = (typeof TOOLS)[number];
/** A part the page put in one of the plot's slots, which the plot never moves, replaces or removes. */
const slotted = (node: Node): boolean => node instanceof Element && node.hasAttribute('data-ir-slot');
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

/** What a drawing asks of the page, read before anything of it is written. */
interface Measured {
  width: number;
  height: number;
  fontSize: string | undefined;
  direction: string | undefined;
  /** How wide a thickness step is, in the drawing's own pixels. */
  thick: number | undefined;
  /** The room the brand sets for the axes, in pixels, which the stylesheet carries as the box's scroll padding. */
  room?: PlotGiven['room'];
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
 *
 * `look` also draws radar, radial bars, a funnel, a pyramid, tiles, a hundred squares, a map and flows (0203). With `zoom` a
 * person narrows and moves what is shown: by the buttons in the slots `zoomin`, `zoomout`, `earlier` and `later`, by `+`, `-`
 * and Shift with the arrows, by a pinch or a wheel held with Control, and by dragging.
 */
export class IrPlot extends IrBlock {
  protected override get ownTurn(): boolean {
    return true;
  }
  static readonly observedAttributes = ['iconsize', 'tracking', 'label', 'rows', 'x', 'series', 'lines', 'look', 'across', 'bare', 'xkind', 'kind', 'currency', 'endkind', 'endcurrency', 'min', 'max', 'minheight', ...NAMES, ...LINES, 'xname', 'middle', 'size', ...SETTINGS] as const;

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
  declare shown: unknown;

  #kept: Kept = { drawing: undefined, at: -1, notes: [], width: 0, height: 0 };
  #box: HTMLDivElement | undefined;
  /** The names the drawing was made for, kept for a redraw when its size changes. */
  #draw: ((measured: Measured) => void) | undefined;
  /** The figures changed since the drawing was made, so it is made again whatever the size. */
  #due = false;
  /** What a person has zoomed to: the first row shown, how many, and for a map how far in and on which row. */
  #from = 0;
  #count: number | undefined;
  #near = 1;
  #centre: number | undefined;
  /** How many rows there are, and how many are shown. */
  #all = 0;
  #seen = 0;
  /** The rows now in view, in words, kept in the note until the pointer or the focus leaves. */
  #said = '';
  /** The box that listens for a drag, a pinch and a wheel. */
  #zooming: HTMLElement | undefined;
  #pressed = false;

  disconnectedCallback(): void {
    if (this.#box !== undefined) sizes?.unobserve(this.#box);
  }

  /** A look that is still to load is waited for, so the page does not say it is drawn before this is. */
  protected override drawWaits(): Promise<unknown> | undefined {
    return !held.looks && LOADED.includes(this.getAttribute('look') ?? '') ? loadLooks() : undefined;
  }

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      for (const node of [...this.childNodes]) if (!slotted(node)) node.remove();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    // The size of the legend's and the axes' words is small unless a step of the size scale is named (0206).
    const zoomed = this.flag('zoom');
    this.paint(`ir:flex ${zoomed ? 'ir:flex-row ir:flex-wrap ir:justify-end' : 'ir:flex-col'} ir:gap-ir-2 ir:min-w-0 ir:font-ir-body ${this.looks(['size']) || 'ir:text-ir-size-small'} ir:text-ir-ink ${this.looks(['tracking'])} ${this.looks(['maxwidth'])} ${this.space(['thickness'])}`.trim());
    // What a server drew: rows and series are handed over, and are not in the HTML, so one with figures is left as it is until they come.
    // The key may stand before the box.
    const server = this.#box === undefined ? this.querySelector<HTMLElement>(':scope > [role="application"]') : null;
    if (server !== null && (!this.rows || !this.series) && this.querySelector(':scope table > tbody > tr') !== null && this.leftToDrawer()) return;
    // A look not yet loaded leaves what a server drew as it is, so nothing moves while it comes.
    if (server !== null && !held.looks && LOADED.includes(this.getAttribute('look') ?? '') && server.querySelector(':scope > svg') !== null) {
      this.#later();
      return;
    }
    // Over what a server drew, the whole plot is drawn off the page first, and only put there when the two differ (0170).
    const into: HTMLElement = server === null ? this : document.createElement('div');
    if (server !== null) this.#id = /^(.*ir-plot-\d+)-/.exec(server.querySelector('pattern')?.id ?? this.querySelector(':scope > ul pattern')?.id ?? '')?.[1];
    const box = this.#frame(into);
    const look = this.choice('look', LOOKS, 'axes');
    const xkind = this.choice('xkind', XKINDS, 'words');
    // A sunburst's nested rows are read as one list, so the note and the table say every slice.
    this.#tree = look === 'sunburst' ? branches(listOf(this.rows), this.getAttribute('within') ?? '', seriesOf(this.series)[0]?.value ?? '', row => this.#labelOf(row, xkind)) : [];
    const every = look === 'sunburst' ? this.#tree.map(one => one.row) : listOf(this.rows);
    // A list is handed in as a property, and written on a tag it is JSON.
    const shown = this.shown === '' ? undefined : Array.isArray(this.shown) ? this.shown.map(String) : this.#list('shown');
    // A series that is not shown keeps its place, so every other one keeps its name, colour and pattern.
    const series = seriesOf(this.series).map(one => (shown !== undefined && !shown.includes(one.value) ? { ...one, value: '', from: '', size: '', axis: 'start' as const } : one));
    this.#all = every.length;
    const windowed = zoomed && look !== 'map';
    const count = windowed ? Math.min(this.#count ?? every.length, every.length) : every.length;
    this.#from = windowed ? Math.max(0, Math.min(this.#from, every.length - count)) : 0;
    const rows = every.slice(this.#from, this.#from + count);
    this.#seen = rows.length;
    const bare = this.flag('bare');
    const names = series.map((_, index) => this.getAttribute(NAMES[index] as string) ?? '');
    const source = this.getAttribute('source') ?? '';
    const target = this.getAttribute('target') ?? '';
    const labels = look === 'sunburst' ? this.#tree.map(one => one.path.join(' – ')) : rows.map(row => (look === 'flows' ? `${placeOf(row, source)} – ${placeOf(row, target)}` : this.#labelOf(row, xkind)));
    const lines: RefLine[] = listOf(this.lines)
      .slice(0, 4)
      .flatMap((line, index) => {
        const given = numberIn(line, 'at');
        if (given === undefined) return [];
        const axis = line['axis'] === 'end' ? 'end' : line['axis'] === 'x' ? 'x' : 'start';
        // A row's place along the bottom is counted from the first row, also when the plot is zoomed past it.
        const at = axis === 'x' && xkind !== 'number' ? given - this.#from : given;
        const tone = (['muted', 'action', 'danger', 'success', 'warning'] as const).find(one => one === line['tone']);
        const dash = (['solid', 'dashed', 'dotted'] as const).find(one => one === line['dash']);
        const place = (['start', 'middle', 'end'] as const).find(one => one === line['place']);
        return [{ at, axis, name: this.getAttribute(LINES[index] as string) ?? '', tone, dash, strong: line['strong'] === true, place } as RefLine];
      });
    box.setAttribute('aria-label', label);
    box.style.setProperty('block-size', `var(--media-height-${this.scaleStep('minheight', bare ? 'short' : 'regular')})`);
    if (bare && !this.hasAttribute('minheight')) box.style.setProperty('block-size', 'var(--tap-roomy)');
    if (this.hasAttribute('rowheight') && look === 'axes') {
      // As tall as its rows, with room for what is written beside them and no more.
      const figured = !bare && (this.getAttribute('axes') === 'x' || this.getAttribute('axes') === 'both' || !this.hasAttribute('axes'));
      const beside = (figured ? 2.6 : 0) + (this.getAttribute('xtitle') ? 1.4 : 0) + (this.getAttribute('ytitle') ? 1.4 : 0);
      box.style.setProperty('block-size', `calc(${rows.length} * var(--space-${this.scaleStep('rowheight', '6')}) + ${beside.toFixed(1)}em)`);
    }
    // A grid of a set cell size is only as tall as its lines of cells, and never taller than a plot is. A height said is kept.
    const cell = look === 'cells' && !this.hasAttribute('minheight') ? CELL_EMS[this.choice('cellsize', ['fit', 'small', 'regular', 'large'] as const, 'fit')] : 0;
    if (cell > 0) {
      const gap = { none: 0, small: 2, regular: 4 }[this.choice('cellgap', ['none', 'small', 'regular'] as const, 'small')];
      // Under the grid are the names of its columns, on their side where that is asked, and over it the words over chosen ones.
      const under = this.flag('turnlabels') ? 1 + 0.6 * Math.max(0, ...labels.map(one => one.length)) : 1.8;
      const over = this.#tops({ rows, labels }) === undefined ? 0 : 1.6;
      box.style.setProperty('block-size', `min(calc(${series.filter(one => one.value !== '').length} * (${cell}em + ${gap}px) + ${under + over}em), var(--media-height-regular))`);
    }
    if (zoomed) box.style.setProperty('touch-action', 'pan-y');
    else box.style.removeProperty('touch-action');
    const whole = PARTS.includes(look);
    // Added up once, not once for each row.
    const total = SHARED_OUT.includes(look) ? (look === 'sunburst' ? rows.filter((_, index) => this.#tree[index]?.depth === 0) : rows).reduce((sum, one) => sum + Math.max(numberIn(one, series[0]?.value ?? '') ?? 0, 0), 0) : undefined;
    this.#kept.notes = rows.map((row, at) => this.#note(row, labels[at] as string, series, names, total));
    const note = box.querySelector<HTMLElement>(':scope > [role="status"]');
    // A class, not a style: a released stylesheet's utilities are important, and a style would lose to one.
    const listed = this.getAttribute('note') === 'list';
    note?.classList.toggle('ir:whitespace-pre', listed);
    note?.classList.toggle('ir:whitespace-nowrap', !listed);
    const told = { rows, series, labels, names, lines, look, bare, xkind };
    this.#id ??= nextId('ir-plot');
    const waits = willMeasure();
    if (!waits) this.#paintDrawing(box, told, server ?? box);
    // The key of a grid, or of one series on axes, can be left out. With more series it stays, since it names them.
    const none = bare || look === 'flows' || (this.flag('nokey') && (look === 'cells' || series.filter(one => one.value !== '').length < 2));
    // A sunburst's key names its top slices only, which give their colour to all under them.
    const tops = this.#tree.filter(one => one.depth === 0).map(one => one.path[0]!);
    if (look === 'map') this.#bandKey(into, every, series.slice(0, 1));
    else if (look === 'cells' && this.getAttribute('shade') === 'bands' && !this.flag('nokey')) this.#bandKey(into, every, series);
    else if (look === 'sunburst') this.#legend(into, none ? [] : tops, tops.map((_, at) => (at % 8) + 1), undefined, false);
    else this.#legend(into, none ? [] : whole ? labels : names.map((name, index) => (series[index]?.value === '' ? '' : name)), whole ? rows.map((_, at) => ((at % 8) + 1)) : series.map(one => one.colour), whole ? undefined : series, look === 'cells');
    // A screen reader is given every row, also when the drawing is zoomed to some of them.
    const titles = [label, this.getAttribute('ytitle') ?? '', this.getAttribute('xtitle') ?? ''].filter(part => part !== '').join(', ');
    this.#table(into, titles, label, every, series, names, rows.length === every.length ? labels : every.map(row => this.#labelOf(row, xkind)), lines.map(line => (line.axis === 'x' && xkind !== 'number' ? { ...line, at: line.at + this.#from } : line)));
    if (!waits || this.#kept.drawing === undefined) this.#show(this.#kept.at, false);
    if (server !== null) this.#take(into, server);
    const kept = this.#box!;
    // A box put in place of the server's may be of another size than what was measured.
    if (!waits && server !== null && kept !== server) this.#paintDrawing(kept, told);
    this.#due = waits;
    if (zoomed && this.#zooming !== kept) this.#listenZoom(kept);
    this.#draw = measured => {
      this.#paintDrawing(kept, told, kept, measured);
      if (this.#due) this.#show(this.#kept.at, false, measured.width);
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
    const box = this.#box!;
    const first = made.indexOf(box);
    const svg = box.querySelector(':scope > svg');
    const old = server.querySelector(':scope > svg');
    if (svg === null) {
      // The drawing comes once the box is measured, and takes the place of this one unless it is the same.
      const rest = [...server.childNodes].filter(node => node !== old);
      const settings = server.getAttributeNames();
      const same = settings.length === box.getAttributeNames().length && settings.every(name => server.getAttribute(name) === box.getAttribute(name));
      if (same && rest.length === box.childNodes.length && rest.every((node, at) => node.isEqualNode(box.childNodes[at]!))) made[first] = server as HTMLDivElement;
    } else if (old !== null && !old.isEqualNode(svg)) {
      // The two boxes are compared without their drawings, and the one kept takes the new one.
      old.remove();
      svg.remove();
      const same = server.isEqualNode(box);
      (same ? server : box).prepend(svg);
      if (same) made[first] = server as HTMLDivElement;
    } else if (server.isEqualNode(box)) made[first] = server as HTMLDivElement;
    const focused = focusedIn(server) === server;
    const own = (): ChildNode[] => [...this.childNodes].filter(node => !slotted(node));
    made.forEach((node, at) => {
      const there = own()[at];
      if (there === undefined) this.insertBefore(node, this.querySelector(':scope > [data-ir-slot]'));
      else if (there !== node && !there.isEqualNode(node)) there.replaceWith(node);
    });
    for (const extra of own().slice(made.length)) extra.remove();
    if (server.parentNode === this) {
      this.#box = server as HTMLDivElement;
      this.#listen(this.#box);
      return;
    }
    if (focused) this.#box!.focus({ preventScroll: true });
  }

  /** The box a person moves into, and the note in it. Made once, and kept. */
  #frame(into: HTMLElement): HTMLDivElement {
    if (this.#box !== undefined) {
      if (this.#box.parentNode !== this) {
        for (const node of [...this.childNodes]) if (!slotted(node)) node.remove();
        this.prepend(this.#box);
      }
      return this.#box;
    }
    const box = document.createElement('div');
    box.setAttribute('role', 'application');
    box.tabIndex = 0;
    box.className = 'ir:relative ir:block ir:w-full ir:ir-focus ir:rounded-ir-control';
    const note = document.createElement('div');
    note.setAttribute('role', 'status');
    note.className = 'ir:absolute ir:bg-ir-surface ir:border-solid ir:border-(length:--rule-width) ir:border-ir-line ir:rounded-ir-control ir:p-ir-2';
    note.hidden = true;
    box.append(note);
    for (const node of [...into.childNodes]) if (!slotted(node)) node.remove();
    into.prepend(box);
    this.#box = box;
    this.#listen(box);
    return box;
  }

  #listen(box: HTMLDivElement): void {
    box.addEventListener('keydown', event => this.#key(event));
    // A mouse that moves over, and a finger or a pen that taps. Nothing here is dragged.
    box.addEventListener('mousemove', event => this.#point(event));
    box.addEventListener('pointerdown', event => this.#point(event));
    box.addEventListener('mouseleave', () => {
      if (box.contains(document.activeElement)) return;
      this.#said = '';
      this.#show(-1, false);
    });
    box.addEventListener('blur', () => {
      this.#said = '';
      this.#show(-1, false);
    });
  }

  /** Listened for only on a plot that can be zoomed. Dragging and pinching have the buttons and the keys beside them. */
  #listenZoom(box: HTMLDivElement): void {
    this.#zooming = box;
    if (!this.#pressed) {
      this.#pressed = true;
      this.addEventListener('press', event => {
        const slot = [...this.children].find(child => child.contains(event.target as Node))?.getAttribute('data-ir-slot');
        const tool = TOOLS.find(one => one === slot);
        if (tool !== undefined) this.#tool(tool);
      });
    }
    const held = new Map<number, readonly [number, number]>();
    let start: { x: number; y: number; apart: number } | undefined;
    const apart = (): number => {
      const [a, b] = [...held.values()];
      return a === undefined || b === undefined ? 0 : Math.hypot(a[0] - b[0], a[1] - b[1]);
    };
    box.addEventListener('pointerdown', event => {
      held.set(event.pointerId, [event.clientX, event.clientY]);
      start = { x: event.clientX, y: event.clientY, apart: apart() };
    });
    box.addEventListener('pointermove', event => {
      if (start === undefined || !held.has(event.pointerId)) return;
      held.set(event.pointerId, [event.clientX, event.clientY]);
      if (held.size > 1) {
        const now = apart();
        if (now > start.apart * 1.25 || now < start.apart * 0.8) {
          this.#tool(now > start.apart ? 'zoomin' : 'zoomout');
          start = { ...start, apart: now };
        }
        return;
      }
      // A drag of one row's room moves the rows by one.
      const down = this.flag('across');
      const room = (down ? box.clientHeight : box.clientWidth) / Math.max(this.#seen, 1);
      const moved = down ? event.clientY - start.y : (event.clientX - start.x) * (getComputedStyle(this).direction === 'rtl' ? -1 : 1);
      const steps = Math.trunc(moved / Math.max(room, 8));
      if (steps === 0 || this.getAttribute('look') === 'map') return;
      start = { ...start, x: event.clientX, y: event.clientY };
      this.#move(-steps);
    });
    for (const name of ['pointerup', 'pointercancel', 'pointerleave'] as const) {
      box.addEventListener(name, event => {
        held.delete((event as PointerEvent).pointerId);
        if (held.size === 0) start = undefined;
      });
    }
    // The page still scrolls under a plain wheel: only a wheel held with Control, as a pinch of a trackpad is, zooms.
    box.addEventListener('wheel', event => {
      const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      if (!event.ctrlKey && !sideways) return;
      event.preventDefault();
      if (event.ctrlKey) this.#tool(event.deltaY < 0 ? 'zoomin' : 'zoomout');
      else this.#move(Math.sign(event.deltaX));
    }, { passive: false });
  }

  #tool(tool: Tool): void {
    const map = this.getAttribute('look') === 'map';
    const at = this.#kept.at;
    if (tool === 'zoomin' || tool === 'zoomout') {
      const inward = tool === 'zoomin';
      if (map) {
        this.#near = Math.min(16, Math.max(1, inward ? this.#near * 2 : this.#near / 2));
        this.#centre = at < 0 ? this.#centre : at;
      } else {
        const now = Math.min(this.#count ?? this.#all, this.#all);
        const next = Math.max(Math.min(2, this.#all), Math.min(this.#all, inward ? Math.floor(now / 1.5) : Math.ceil(now * 1.5)));
        // The row the note is about, or the middle of what is shown, stays in view.
        const middle = this.#from + (at < 0 ? now / 2 : at);
        this.#from = Math.round(middle - next / 2);
        this.#count = next;
      }
      this.#redraw();
    } else if (map) {
      // On a map the buttons step from shape to shape, and the view follows.
      const next = Math.min(Math.max((this.#centre ?? Math.max(at, 0)) + (tool === 'later' ? 1 : -1), 0), this.#all - 1);
      this.#centre = next;
      this.#redraw();
      this.#show(next, true);
    } else this.#move((tool === 'later' ? 1 : -1) * Math.max(1, Math.round(this.#seen / 4)));
  }

  #move(rows: number): void {
    const next = Math.max(0, Math.min(this.#from + rows, this.#all - this.#seen));
    if (next === this.#from) return;
    this.#from = next;
    this.#redraw();
  }

  /** Draws what is now in view, and says which rows it runs from and to. */
  #redraw(): void {
    this.#kept.at = -1;
    this.update();
    if (this.getAttribute('look') === 'map') return;
    const xkind = this.choice('xkind', XKINDS, 'words');
    const rows = listOf(this.rows).slice(this.#from, this.#from + this.#seen);
    this.#said = [rows[0], rows.at(-1)].flatMap(row => (row === undefined ? [] : [this.#labelOf(row, xkind)])).join(' – ');
    this.#show(-1, true);
  }

  /** A setting that is a list: handed in as one, or written as JSON. */
  #list(name: string): readonly string[] {
    try {
      const read = JSON.parse(this.getAttribute(name) ?? '[]') as unknown;
      return Array.isArray(read) ? read.map(String) : [];
    } catch {
      return [];
    }
  }

  /** Draws when the box is first measured, and again when it takes another size. Watched anew, a box is measured again. */
  #watch(box: HTMLDivElement): void {
    sizes ??= new ResizeObserver(entries => {
      // Every plot is measured before any is drawn: a size or style read after a drawing has the browser style the page again.
      const due = entries.flatMap(({ target }) => {
        const plot = target.parentElement as IrPlot | null;
        return plot !== null && plot.#draw !== undefined && (plot.#due || plot.#kept.width !== target.clientWidth || plot.#kept.height !== target.clientHeight) ? [{ plot, box: target as HTMLElement }] : [];
      });
      const measured = IrPlot.#measure(due.map(one => [one.plot, one.box, one.box] as const));
      due.forEach((one, at) => one.plot.#draw!(measured[at]!));
    });
    if (this.#due) sizes.unobserve(box);
    sizes.observe(box);
  }

  #paintDrawing(box: HTMLDivElement, told: { rows: readonly Row[]; series: readonly Series[]; labels: readonly string[]; names: readonly string[]; lines: PlotGiven['lines']; look: (typeof LOOKS)[number]; bare: boolean; xkind: string }, sized: HTMLElement = box, measured?: Measured): void {
    // The box keeps its height while a look is loaded, so the drawing comes without moving the page.
    if (LOADED.includes(told.look) && !held.looks) {
      this.#later();
      return;
    }
    const read = measured ?? IrPlot.#measure([[this, box, sized]])[0]!;
    // A server has no sizes: it draws at these, and the browser draws again at the box's own.
    const width = read.width || 600;
    const height = read.height || 300;
    // With no size there is no type to measure by either, so a page never laid out gets what a server draws.
    const laidOut = read.width > 0;
    const given: PlotGiven = {
      width,
      height,
      em: (laidOut && Number.parseFloat(read.fontSize ?? '')) || 14,
      rtl: (read.direction ?? this.closest('[dir]')?.getAttribute('dir')) === 'rtl',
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
      thick: read.thick,
      inside: this.getAttribute('valueplace') === 'inside',
      tops: this.#tops(told),
      barShare: { thin: 0.4, regular: 0.8, wide: 1 }[this.choice('barwidth', ['thin', 'regular', 'wide'] as const, 'regular')],
      round: this.hasAttribute('round') ? this.scaleStep('round', 'control') : undefined,
      grid: this.choice('grid', ['value', 'rows', 'both', 'none'] as const, 'value'),
      axes: this.choice('axes', ['both', 'x', 'y', 'none'] as const, 'both'),
      log: this.getAttribute('scale') === 'log',
      endLog: this.getAttribute('endscale') === 'log',
      xmin: this.count('xmin'),
      xmax: this.count('xmax'),
      values: this.hasAttribute('values') ? this.choice('values', ['figure', 'name', 'both'] as const, 'figure') : undefined,
      outside: this.getAttribute('valueplace') === 'outside',
      xtitle: this.getAttribute('xtitle') ?? '',
      ytitle: this.getAttribute('ytitle') ?? '',
      turn: this.flag('turnlabels'),
      cellsize: this.choice('cellsize', ['fit', 'small', 'regular', 'large'] as const, 'fit'),
      cellgap: this.choice('cellgap', ['none', 'small', 'regular'] as const, 'small'),
      tint: this.getAttribute('shade') === 'tint',
      banded: this.getAttribute('shade') === 'bands',
      soft: this.getAttribute('barfill') === 'soft' && this.getAttribute('valueplace') === 'inside' && this.flag('across'),
      tight: this.hasAttribute('rowheight'),
      room: read.room,
      axisline: this.flag('axisline'),
      griddash: this.flag('griddash'),
      flush: this.flag('flush'),
    };
    const drawing = this.#drawn(told.look, given);
    const svg = shape('svg', { viewBox: `0 0 ${width} ${height}`, width: '100%', height: '100%', fill: 'none', 'aria-hidden': 'true', focusable: 'false' });
    svg.setAttribute('class', 'ir:block ir:absolute ir:inset-0');
    // The drawing places its own words, so its direction is fixed. The browser still orders the letters of each.
    svg.style.setProperty('direction', 'ltr');
    // Said here too: before the stylesheet is there, a drawing in a line of words makes its box taller, which draws it again.
    svg.style.setProperty('display', 'block');
    svg.append(...drawing.parts);
    const old = box.querySelector(':scope > svg');
    if (old === null) box.prepend(svg);
    else if (!old.isEqualNode(svg)) old.replaceWith(svg);
    this.#kept = { ...this.#kept, drawing, width: read.width, height: read.height };
  }

  /** Draws again once the looks have come. */
  #later(): void {
    void loadLooks().then(() => {
      if (held.looks && this.isConnected) this.redraw();
    });
  }

  /**
   * Reads what each drawing needs: every probe of a thickness step is put in, then everything is read, then the probes are taken
   * out, so any number of plots has the browser style and lay out once. A thickness is read only where one is named, by a probe
   * that carries the step's own class: `--ir-thickness` does not inherit.
   */
  static #measure(plots: readonly (readonly [plot: IrPlot, box: HTMLElement, sized: HTMLElement])[]): Measured[] {
    const probes = plots.map(([plot, box]) => {
      if (!plot.hasAttribute('thickness') || !plot.isConnected) return undefined;
      const probe = document.createElement('span');
      probe.dataset['irProbe'] = '';
      probe.style.setProperty('position', 'absolute');
      probe.className = plot.space(['thickness']);
      probe.style.setProperty('inline-size', 'var(--ir-thickness)');
      box.append(probe);
      return probe;
    });
    const read = plots.map(([plot, , sized], at): Measured => {
      const style = plot.isConnected && typeof getComputedStyle === 'function' ? getComputedStyle(plot) : undefined;
      const room = (side: string): number | undefined => {
        const set = Number.parseFloat(style?.getPropertyValue(`scroll-padding-${side}`) ?? '');
        return Number.isFinite(set) ? set : undefined;
      };
      return { width: sized.clientWidth, height: sized.clientHeight, fontSize: style?.fontSize, direction: style?.direction, thick: probes[at]?.offsetWidth || undefined, room: { start: room('inline-start'), end: room('inline-end'), top: room('block-start'), bottom: room('block-end') } };
    });
    for (const probe of probes) probe?.remove();
    return read;
  }

  /** The words over the columns of a grid that the rows ask for: a row's own words, or its name where the field says true. */
  #tops(told: { rows: readonly Row[]; labels: readonly string[] }): readonly string[] | undefined {
    const field = this.getAttribute('columntop') ?? '';
    if (field === '') return undefined;
    return told.rows.map((row, at) => {
      const said = Object.hasOwn(row, field) ? row[field] : undefined;
      return said === true ? (told.labels[at] ?? '') : typeof said === 'string' ? said : '';
    });
  }

  #id: string | undefined;
  /** The nested rows of a sunburst, as one list. */
  #tree: readonly Branch[] = [];

  #drawn(look: (typeof LOOKS)[number], given: PlotGiven): Drawing {
    switch (look) {
      case 'pie':
      case 'donut':
        return slices(given, look === 'donut');
      case 'cells':
        return cells(given);
      case 'radar':
        return held.looks!.radar(given);
      case 'radial':
        return held.looks!.radial(given);
      case 'funnel':
        return held.looks!.funnel(given);
      case 'pyramid':
        return held.looks!.pyramid(given);
      case 'tree':
        return held.looks!.tree(given);
      case 'waffle':
        return held.looks!.waffle(given);
      case 'sunburst':
        return held.looks!.sunburst(given, this.#tree);
      case 'map':
        return held.looks!.map(given, { shape: this.getAttribute('shape') ?? '', mercator: this.getAttribute('projection') === 'mercator', zoom: this.#near, centre: this.#centre });
      case 'flows':
        return held.looks!.flows(given, this.getAttribute('source') ?? '', this.getAttribute('target') ?? '');
      default:
        return axes(given);
    }
  }

  /** A map's key, and a banded grid's: each band with its pattern, its strength and the figures it runs between. */
  #bandKey(into: HTMLElement, rows: readonly Row[], series: readonly Series[]): void {
    const one = series[0];
    const values = series.flatMap(each => rows.flatMap(row => numberIn(row, each.value) ?? []));
    if (one === undefined || values.length === 0 || this.flag('bare')) {
      into.querySelector(':scope > ul')?.remove();
      return;
    }
    const bands = bandsOf(values, this.count('min'), this.count('max'));
    const step = (bands.high - bands.low) / BANDS;
    const id = `${this.#id}-key`;
    this.#keyOf(into, Array.from({ length: BANDS }, (_, band) => {
      const swatch = this.#swatch();
      swatch.append(patterns(`${id}${band}`, BANDS), ...filled(() => shape('rect', { x: -7, y: -7, width: 14, height: 14, rx: 2 }), `${id}${band}`, band, one.colour));
      swatch.querySelector(':scope > rect')?.setAttribute('fill-opacity', String(0.35 + 0.65 * ((band + 0.5) / BANDS)));
      return [swatch, `${this.#write(bands.low + step * band, one.axis)} – ${this.#write(bands.low + step * (band + 1), one.axis)}`] as const;
    }));
  }

  #swatch(): SVGSVGElement {
    const swatch = shape('svg', { viewBox: '-8 -8 16 16', fill: 'none', focusable: 'false' });
    const step = this.scaleStep('iconsize', '');
    if (step !== '') swatch.classList.add(`ir-iconsize-${step}`);
    else {
      swatch.style.setProperty('inline-size', '1em');
      swatch.style.setProperty('block-size', '1em');
    }
    return swatch;
  }

  /** The key's list, above the drawing or below it, with each of its lines. */
  #keyOf(into: HTMLElement, lines: readonly (readonly [SVGSVGElement, string])[]): void {
    let list = into.querySelector<HTMLUListElement>(':scope > ul');
    const above = this.getAttribute('keyplace') === 'above';
    if (list === null) {
      list = document.createElement('ul');
      list.setAttribute('aria-hidden', 'true');
    }
    const align = this.choice('keyalign', ['start', 'center', 'end'] as const, 'center');
    const justify = { start: 'ir:justify-start', center: 'ir:justify-center', end: 'ir:justify-end' }[align];
    const name = `ir:flex ir:flex-wrap ${justify} ir:gap-ir-2${this.flag('zoom') ? ' ir:w-full' : ''}`;
    if (list.className !== name) list.className = name;
    if (above && this.#box?.previousElementSibling !== list) this.#box?.before(list);
    else if (!above && this.#box?.nextElementSibling !== list) this.#box?.after(list);
    const items = lines.map(([swatch, text]) => {
      const item = document.createElement('li');
      item.className = 'ir:inline-flex ir:items-center ir:gap-ir-1';
      item.append(swatch, text);
      return item;
    });
    this.fillWith(list, items);
  }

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

  #note(row: Row, label: string, series: readonly Series[], names: readonly string[], total: number | undefined): string {
    if (total !== undefined) {
      const field = series[0]?.value ?? '';
      const share = total === 0 ? 0 : Math.max(numberIn(row, field) ?? 0, 0) / total;
      return `${label}: ${series[0] === undefined ? '' : this.#figure(row, series[0])} (${formatWith({ kind: 'percent' }, share, {}, { locale: this.locale(), words: {} })})`;
    }
    const figures = series.flatMap((one, index) => {
      const figure = this.#figure(row, one);
      return figure === '' ? [] : [`${names[index] === '' ? '' : `${names[index]}: `}${figure}`];
    });
    // As a list, the row's name stands over a line for each series.
    return [label, ...figures].filter(part => part !== '').join(this.getAttribute('note') === 'list' ? '\n' : ', ');
  }

  /** Says which colour, pattern and shape is which. A screen reader has the table's heads instead. A grid's cells have no pattern. */
  #legend(into: HTMLElement, names: readonly string[], colours: readonly number[], series: readonly Series[] | undefined, plain: boolean): void {
    if (names.every(name => name === '')) {
      into.querySelector(':scope > ul')?.remove();
      return;
    }
    const id = `${this.#id}-key`;
    const lines = names.flatMap((name, index) => {
      if (series !== undefined && series[index]?.value === '') return [];
      const swatch = this.#swatch();
      const colour = colours[index] as number;
      const kind = series?.[index]?.kind;
      const square = (): SVGElement => shape('rect', { x: -7, y: -7, width: 14, height: 14, rx: 2 });
      if (plain || series?.[index]?.hatched) swatch.append(paint(square(), colourOf(colour)));
      else if (kind === 'mark') swatch.append(paint(shape('path', { d: this.flag('across') ? 'M0-7V7' : 'M-7 0H7', 'stroke-width': 3 }), 'none', colourOf(colour)));
      else if (kind === 'line') swatch.append(paint(shape('path', { d: 'M-8 0H8', 'stroke-width': 2, 'stroke-dasharray': dashOf(series?.[index], index) }), 'none', colourOf(colour)), marker(index, colour, 0, 0));
      else if (kind === 'point') swatch.append(marker(index, colour, 0, 0, 1.4));
      else swatch.append(patterns(`${id}${index}`, index + 1), ...filled(square, `${id}${index}`, index, colour));
      return [[swatch, name] as const];
    });
    this.#keyOf(into, lines);
  }

  /** The same figures as a table, for a screen reader: a head for each series and a line for each row. */
  #table(into: HTMLElement, title: string, label: string, rows: readonly Row[], series: readonly Series[], names: readonly string[], labels: readonly string[], lines: PlotGiven['lines']): void {
    let holder = into.querySelector<HTMLDivElement>(':scope > div:not([role])');
    if (holder === null) {
      holder = document.createElement('div');
      holder.className = 'ir:sr-only';
      into.insertBefore(holder, into.querySelector(':scope > [data-ir-slot]'));
    }
    const table = document.createElement('table');
    const caption = document.createElement('caption');
    caption.textContent = title;
    const head = document.createElement('thead');
    const top = document.createElement('tr');
    const columns = series.flatMap((one, index) => (one.value === '' ? [] : [index]));
    for (const name of [this.getAttribute('xname') || label, ...columns.map(index => names[index] ?? '')]) {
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
    rows.forEach((row, at) => line(labels[at] as string, columns.map(index => this.#figure(row, series[index]!))));
    const numbered = this.getAttribute('xkind') === 'number';
    for (const one of lines) if (one.name !== '') line(one.name, [one.axis !== 'x' ? this.#write(one.at, one.axis) : numbered ? this.#write(one.at, 'x') : (labels[Math.round(one.at) - 1] ?? this.#write(one.at, 'x'))]);
    table.append(caption, head, body);
    this.fillWith(holder, [table]);
  }

  /** Puts the note by a row, or takes it away. `spoken` says it is read out, as when the keys asked for it. */
  #show(at: number, spoken: boolean, boxWidth?: number): void {
    const note = this.#box?.querySelector<HTMLElement>(':scope > [role="status"]');
    if (note === null || note === undefined) return;
    const spot = this.#kept.drawing?.spots[at];
    this.#kept.at = spot === undefined ? -1 : at;
    if (spot !== undefined) this.#said = '';
    note.setAttribute('aria-live', spoken || this.#said !== '' ? 'polite' : 'off');
    note.hidden = spot === undefined && this.#said === '';
    this.setText(note, spot === undefined ? this.#said : (this.#kept.notes[at] as string));
    if (spot === undefined) {
      if (this.#said !== '') for (const name of ['left', 'top', 'translate']) note.style.removeProperty(name);
      return;
    }
    // Over the mark, and turned to the other side of it past the middle, so it stays in the box.
    const width = (boxWidth ?? this.#box!.clientWidth) || 600;
    note.style.setProperty('left', `${Math.round(spot.x)}px`);
    note.style.setProperty('top', `${Math.round(spot.y)}px`);
    note.style.setProperty('translate', `${spot.x > width / 2 ? '-100%' : '0'} ${spot.y > 40 ? '-100%' : '0'}`);
  }

  #point(event: MouseEvent): void {
    const box = this.#box!;
    // Over the note itself, the note stays: it can be pointed at and read.
    if ((event.target as Element).closest('[role="status"]') !== null) return;
    const edge = box.getBoundingClientRect();
    const x = event.clientX - edge.left;
    const y = event.clientY - edge.top;
    const at = this.#kept.drawing?.nearest(x, y);
    if (at === undefined) return;
    this.#show(at, false);
    if (!this.flag('follow')) return;
    // It follows along one direction only, and keeps its edge at the row, so the pointer can still go onto it (1.4.13).
    const note = box.querySelector<HTMLElement>(':scope > [role="status"]');
    const spot = this.#kept.drawing?.spots[at];
    if (note === null || spot === undefined) return;
    const down = this.flag('across');
    note.style.setProperty(down ? 'left' : 'top', `${Math.round(down ? x : y)}px`);
    note.style.setProperty('translate', down ? `-50% ${spot.y > 40 ? '-100%' : '0'}` : `${spot.x > (box.clientWidth || 600) / 2 ? '-100%' : '0'} -50%`);
  }

  #key(event: KeyboardEvent): void {
    const last = (this.#kept.drawing?.spots.length ?? 0) - 1;
    if (last < 0) return;
    const rtl = getComputedStyle(this).direction === 'rtl';
    const on = this.flag('across') ? ['ArrowDown', rtl ? 'ArrowLeft' : 'ArrowRight'] : [rtl ? 'ArrowLeft' : 'ArrowRight', 'ArrowDown'];
    const back = this.flag('across') ? ['ArrowUp', rtl ? 'ArrowRight' : 'ArrowLeft'] : [rtl ? 'ArrowRight' : 'ArrowLeft', 'ArrowUp'];
    const at = this.#kept.at;
    if (this.flag('zoom')) {
      const tool: Tool | undefined = event.key === '+' || event.key === '=' ? 'zoomin' : event.key === '-' ? 'zoomout' : !event.shiftKey ? undefined : back.includes(event.key) ? 'earlier' : on.includes(event.key) ? 'later' : undefined;
      if (tool !== undefined) {
        event.preventDefault();
        this.#tool(tool);
        return;
      }
    }
    const next = on.includes(event.key) ? (at < 0 ? 0 : Math.min(at + 1, last)) : back.includes(event.key) ? (at < 0 ? last : Math.max(at - 1, 0)) : event.key === 'Home' ? 0 : event.key === 'End' ? last : event.key === 'Escape' && at >= 0 ? -1 : undefined;
    if (next === undefined) return;
    event.preventDefault();
    if (event.key === 'Escape') event.stopPropagation();
    this.#show(next, true);
  }
}

reflect(IrPlot);
