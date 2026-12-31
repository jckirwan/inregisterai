/**
 * Long rows (0213): which of a long run of rows are on the page, and where they sit. Only the rows near what is seen are
 * mounted, with the first, the last, the focused row and those around it, the Tab stop and the chosen ones. So the keys that
 * step, page or jump always find the row they go to. The room of the rows that are not there is a margin, or in a table an
 * empty row, sized from the rows that have been measured.
 */

/** The rows mounted before anything can be measured: what a server draws. */
const FIRST = 30;
/** The rows kept each side of the focused one, so an arrow or a page step from it lands on a row that is there. */
const AROUND = 12;
/** A row's height until one is measured. */
const GUESS = 32;

export interface Rows {
  readonly count: number;
  /** The words typing looks for in one row, mounted or not. */
  words(index: number): string;
  /** Mounts one row at once, and gives its first element. */
  reveal(index: number): HTMLElement | undefined;
}

export interface RowPlace {
  readonly rows: Rows;
  readonly index: number;
  /** The room of the rows left out before this one, and after it when it is the last one mounted. */
  readonly before: number;
  readonly after: number;
}

const places = new WeakMap<Node, RowPlace>();

export const rowAt = (node: Node): RowPlace | undefined => places.get(node);

export interface Mounted {
  readonly index: number;
  readonly nodes: readonly Node[];
}

const holdsFocus = (node: Node): boolean => {
  if (!(node instanceof HTMLElement)) return false;
  const active = node.ownerDocument.activeElement;
  if (active === null) return false;
  if (node.contains(active)) return true;
  const id = active.getAttribute('aria-activedescendant');
  return id !== null && id !== '' && (node.id === id || node.querySelector(`[id="${id.replace(/["\\]/g, '\\$&')}"]`) !== null);
};

const KEPT = '[aria-selected="true"], [tabindex="0"], [aria-current]:not([aria-current="false"])';

const kept = (node: Node): boolean => node instanceof HTMLElement && (node.matches(KEPT) || node.querySelector(KEPT) !== null);

/** The box a row takes its room in: in a table, its cell. */
const boxOf = (node: Node): HTMLElement | undefined => (node instanceof HTMLElement ? (node.parentElement?.localName === 'td' ? node.parentElement : node) : undefined);

export class Strip {
  #heights = new Map<number, number>();
  #sum = 0;
  #starts: Float64Array | undefined;
  #from = 0;
  #to = FIRST;
  #mounted: readonly Mounted[] = [];
  #stop: (() => void) | undefined;
  #changed: () => void;
  #count = 0;
  /** A row asked for by a key that jumps to it. */
  asked: number | undefined;
  /** Every row is mounted, as for printing. */
  all = false;

  constructor(changed: () => void) {
    this.#changed = changed;
  }

  /** A different list: what was measured was of other rows. */
  forget(): void {
    this.#heights.clear();
    this.#sum = 0;
    this.#starts = undefined;
  }

  /** Where row `index` starts, from the top of the first. */
  #start(index: number): number {
    if (this.#starts?.length !== this.#count + 1) {
      const each = this.#heights.size === 0 ? GUESS : this.#sum / this.#heights.size;
      const starts = new Float64Array(this.#count + 1);
      for (let at = 0; at < this.#count; at += 1) starts[at + 1] = starts[at]! + (this.#heights.get(at) ?? each);
      this.#starts = starts;
    }
    return this.#starts[index]!;
  }

  #indexAt(y: number): number {
    let low = 0;
    let high = this.#count;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.#start(middle + 1) <= y) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** The indexes to mount, in order. `also` are rows the page says are chosen. */
  pick(count: number, also: Iterable<number> = []): number[] {
    if (count !== this.#count) {
      this.#count = count;
      this.#starts = undefined;
    }
    if (this.all) return Array.from({ length: count }, (_, index) => index);
    const wanted = new Set<number>();
    const add = (index: number): void => {
      if (index >= 0 && index < count) wanted.add(index);
    };
    for (let index = this.#from; index < this.#to; index += 1) add(index);
    add(0);
    add(count - 1);
    for (const index of also) add(index);
    if (this.asked !== undefined) add(this.asked);
    for (const one of this.#mounted) {
      if (one.nodes.some(holdsFocus)) for (let index = one.index - AROUND; index <= one.index + AROUND; index += 1) add(index);
      else if (one.nodes.some(kept)) add(one.index);
    }
    return [...wanted].sort((a, b) => a - b);
  }

  /** Says what is mounted now, for `place` to write its room and for the next pick to keep what is in use. */
  hold(mounted: readonly Mounted[], rows: Rows): void {
    this.#mounted = mounted;
    mounted.forEach((one, at) => {
      const before = this.#start(one.index) - this.#start(at === 0 ? 0 : mounted[at - 1]!.index + 1);
      const after = at === mounted.length - 1 ? this.#start(this.#count) - this.#start(one.index + 1) : 0;
      const place: RowPlace = { rows, index: one.index, before, after };
      for (const node of one.nodes) places.set(node, place);
    });
    this.#watch();
  }

  /** Reads the heights of the rows on the page, and the run of rows that is in view. */
  #measure(): void {
    let changed = false;
    let anchor: { readonly box: HTMLElement; readonly index: number } | undefined;
    for (let at = 0; at < this.#mounted.length; at += 1) {
      const one = this.#mounted[at]!;
      const box = one.nodes[0] === undefined ? undefined : boxOf(one.nodes[0]);
      const rect = box?.getBoundingClientRect?.();
      if (box === undefined || rect === undefined || rect.height <= 0) continue;
      anchor ??= { box, index: one.index };
      // To the next row's top, so a gap between rows is counted with the row above it.
      const following = this.#mounted[at + 1];
      const next = following?.index === one.index + 1 && following.nodes[0] !== undefined ? boxOf(following.nodes[0])?.getBoundingClientRect() : undefined;
      if (next === undefined && this.#heights.has(one.index)) continue;
      const height = next !== undefined && next.top > rect.top ? next.top - rect.top : rect.height;
      const old = this.#heights.get(one.index);
      if (old !== undefined && Math.abs(old - height) < 0.5) continue;
      this.#heights.set(one.index, height);
      this.#sum += height - (old ?? 0);
      changed = true;
    }
    if (changed) this.#starts = undefined;
    if (anchor === undefined) return;
    const view = anchor.box.ownerDocument.defaultView;
    if (view === null) return;
    let top = 0;
    let bottom = view.innerHeight;
    for (let box = anchor.box.parentElement; box !== null && box !== box.ownerDocument.documentElement; box = box.parentElement) {
      if (view.getComputedStyle(box).overflowY === 'visible') continue;
      const rect = box.getBoundingClientRect();
      if (rect.height <= 0) continue;
      top = Math.max(top, rect.top);
      bottom = Math.min(bottom, rect.bottom);
    }
    const origin = anchor.box.getBoundingClientRect().top - this.#start(anchor.index);
    const spare = Math.max(0, bottom - top) / 2;
    this.#from = Math.max(0, this.#indexAt(top - origin - spare) - 1);
    this.#to = Math.min(this.#count, this.#indexAt(bottom - origin + spare) + 2);
  }

  /** Measures, and asks for a drawing when other rows are wanted now. */
  sync(): void {
    this.#measure();
    const wanted = this.pick(this.#count);
    const have = new Set(this.#mounted.map(one => one.index));
    if (wanted.some(index => !have.has(index)) || wanted.length + 8 < have.size) this.#changed();
  }

  /** Listens while the rows are on a page, and lets go by itself once they have been taken off it. */
  #watch(): void {
    const first = this.#mounted[0]?.nodes[0];
    if (this.#stop !== undefined || !(first instanceof Element) || typeof requestAnimationFrame !== 'function') return;
    const page = first.ownerDocument;
    const view = page.defaultView;
    if (view === null) return;
    let waiting = false;
    let seen = false;
    let sized: ResizeObserver | undefined;
    const run = (): void => {
      waiting = false;
      const now = this.#mounted[0]?.nodes[0];
      if (!(now instanceof Element) || !now.isConnected) {
        if (seen) this.#stop?.();
        return;
      }
      // A box that was closed, such as a list behind a button, is measured when it gets a size.
      if (!seen && typeof ResizeObserver === 'function' && now.parentElement !== null) {
        sized = new ResizeObserver(soon);
        sized.observe(now.parentElement);
      }
      seen = true;
      this.sync();
    };
    const soon = (): void => {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(run);
    };
    const print = (event: Event): void => {
      this.all = event.type === 'beforeprint';
      this.#changed();
    };
    const EVENTS = ['scroll', 'focusin', 'keyup'] as const;
    for (const name of EVENTS) page.addEventListener(name, soon, { capture: true, passive: true });
    view.addEventListener('resize', soon, { passive: true });
    view.addEventListener('beforeprint', print);
    view.addEventListener('afterprint', print);
    this.#stop = () => {
      this.#stop = undefined;
      sized?.disconnect();
      for (const name of EVENTS) page.removeEventListener(name, soon, { capture: true });
      view.removeEventListener('resize', soon);
      view.removeEventListener('beforeprint', print);
      view.removeEventListener('afterprint', print);
    };
    soon();
  }
}

const px = (size: number): string => (size > 0.5 ? `${Math.round(size)}px` : '');

/** The empty table row that stands for the rows left out, before or after `row`. */
function room(row: Element, side: 'before' | 'after', size: number): void {
  const beside = side === 'before' ? row.previousElementSibling : row.nextElementSibling;
  let gap = beside?.getAttribute('data-ir-gap') === side ? (beside as HTMLElement) : undefined;
  if (px(size) === '') return gap?.remove();
  if (gap === undefined) {
    gap = row.ownerDocument.createElement('tr');
    gap.setAttribute('data-ir-gap', side);
    gap.setAttribute('aria-hidden', 'true');
    gap.append(row.ownerDocument.createElement('td'));
    if (side === 'before') row.before(gap);
    else row.after(gap);
  }
  const cell = gap.firstElementChild as HTMLTableCellElement;
  cell.setAttribute('colspan', String(row.children.length));
  cell.style.height = px(size);
}

const LISTED = /^(option|listitem|treeitem|menuitem|menuitemradio|menuitemcheckbox|article|radio|tab)$/;

/**
 * Writes where one mounted row stands, once the atom that holds it has put it in its place: how many there are and which this
 * one is, for a screen reader, and the room of the rows left out.
 */
export function placeRow(node: Node): void {
  const place = places.get(node);
  if (place === undefined || !(node instanceof HTMLElement)) return;
  const { rows, index, before, after } = place;
  const cell = node.parentElement;
  const row = cell?.localName === 'td' || cell?.localName === 'th' ? cell.parentElement : null;
  if (row !== null && row !== undefined) {
    const table = row.closest('table');
    if (table === null) return;
    const head = [...(table.tHead?.children ?? [])];
    head.forEach((one, at) => one.setAttribute('aria-rowindex', String(at + 1)));
    const foot = [...(table.tFoot?.children ?? [])];
    foot.forEach((one, at) => one.setAttribute('aria-rowindex', String(head.length + rows.count + at + 1)));
    table.setAttribute('aria-rowcount', String(head.length + rows.count + foot.length));
    row.setAttribute('aria-rowindex', String(head.length + index + 1));
    room(row, 'before', before);
    room(row, 'after', after);
    return;
  }
  if (node.localName === 'ir-option' || LISTED.test(node.getAttribute('role') ?? '')) {
    node.setAttribute('aria-setsize', String(rows.count));
    node.setAttribute('aria-posinset', String(index + 1));
  }
  node.style.marginBlockStart = px(before);
  node.style.marginBlockEnd = px(after);
}
