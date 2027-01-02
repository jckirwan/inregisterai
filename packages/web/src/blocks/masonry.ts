import { ownValue } from '../own.ts';
import { SizeWatch, readColumns } from '../responsive.ts';
import { IrBlock, reflect } from './base.ts';
import { listed } from './listed.ts';

/** The old names of a gap, until the check refuses them (0024). They mean steps 2, 4 and 5 of the space scale. */
const OLD_GAPS: Readonly<Record<string, string>> = { small: '2', regular: '4', large: '5' };

const FILLS = ['shortest', 'in-turn', 'down'] as const;

/**
 * `ir-masonry`: blocks of different heights in columns, each column packed close, like a wall of bricks.
 * Props: `columns`, `gap`, `gapinline`, `gapblock`, `fill`, `pins`, `motion`. Raises `arrange`. Slot: `items`.
 *
 * `columns` is written the Tailwind way. It follows the screen (`"1 md:2 xl:3"`), the nearest container (`"1 @md:2"`),
 * or a named container (`"1 @3xl/page:2 @6xl/page:3"`). A container is any node marked with `container` in a page or composite.
 *
 * It is a real CSS grid. Each block takes as many one-pixel rows as it is tall, so blocks pack under each other without gaps.
 * The blocks stay in the order they were given, so keyboard and screen reader order is the page's order.
 * `fill` says where the next block goes: `shortest` puts it in the column that ends highest, `in-turn` puts it in the next
 * column along, starting again at the first, the way most masonry libraries do. `down` fills the first column, then the
 * next, so the order reads down each column. `pins` holds a block to a column.
 */
export class IrMasonry extends IrBlock {
  // It follows the page while it is on it, and lets go when it leaves, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  static readonly observedAttributes = ['columns', 'gap', 'fill', 'padding', 'paddinginline', 'paddingblock', 'gapinline', 'gapblock', 'pins', 'motion', 'list'] as const;

  declare columns: string;
  declare gap: string;
  declare fill: string;

  readonly #size = new SizeWatch(this, () => this.#queue());
  #watch: ResizeObserver | undefined;
  #queued = false;

  disconnectedCallback(): void {
    this.#watch?.disconnect();
    this.#size.stop();
  }

  protected override update(): void {
    const text = this.getAttribute('columns') ?? '1';
    let columns = readColumns(text);
    if (columns === undefined) {
      console.warn(`InRegisterAi: masonry cannot read the columns ${JSON.stringify(text)}. It shows one column. Write it like "1 md:2 xl:3" or "1 @3xl/page:2".`);
      columns = { base: 1, on: { kind: 'screen' }, steps: [] };
    }
    this.#size.follow(columns);
    listed(this, this.flag('list'));
    const named = this.scaleStep('gap', '4');
    const gap = ownValue(OLD_GAPS, named) ?? named;
    // Rows stay their natural height until the blocks are measured, with the gap between them, so a page drawn on a server, or
    // before this runs, still reads well and does not move when the blocks are placed (issue 421).
    // The room one way apart from the other beats `gap`, and each may change by screen size.
    this.paint(`ir:grid ir:min-w-0 ir:items-start ${this.perScreen('gap') || `ir-gap-${gap}`} ${this.space(['gapinline', 'gapblock'])} ${this.space(['padding', 'paddinginline', 'paddingblock'])}`);
    // Placing the blocks changes the sizes this watches, so a size change is answered on the next frame. Answered inside
    // the observer's own turn, it would make the observer fire again in the same frame ("ResizeObserver loop").
    this.#watch ??= new ResizeObserver(() => this.#queueFrame());
    this.#watch.disconnect();
    this.#watch.observe(this);
    for (const item of this.#items()) this.#watch.observe(item);
    this.#guess(columns);
    this.#queue();
    // A block the page adds, removes or moves is placed again.
    this.watchChildren(() => this.update());
  }

  /**
   * Before anything is measured, as on a server, puts each block where it goes when all are of one height, so a page drawn
   * there keeps its blocks in their columns as it wakes. Only where the number of columns is the same on every screen.
   */
  #guess(columns: NonNullable<ReturnType<typeof readColumns>>): void {
    if (this.#placed !== undefined || columns.steps.length > 0 || columns.base < 2) return;
    const items = this.#items();
    const ends: number[] = Array.from({ length: columns.base }, () => 0);
    items.forEach((item, index) => {
      const column = this.#columnOf(index, items.length, ends);
      item.style.gridColumn = `${column + 1}`;
      item.style.gridRow = `${(ends[column] = (ends[column] as number) + 1)}`;
    });
  }

  /** The column the block at `index` of `total` goes in, where `ends` is how far down each column is filled. */
  #columnOf(index: number, total: number, ends: readonly number[]): number {
    const count = ends.length;
    // A column a block is held to, counted from 1, one for each block in order. Anything else leaves it free.
    const pin = Number((this.getAttribute('pins') ?? '').split(/\s+/)[index] ?? 0);
    if (Number.isInteger(pin) && pin >= 1) return Math.min(pin, count) - 1;
    const fill = this.choice('fill', FILLS, 'shortest');
    if (fill === 'in-turn') return index % count;
    if (fill !== 'down') return ends.indexOf(Math.min(...ends));
    // Down the columns, in order: the first columns take one more when the blocks do not share out evenly.
    const each = Math.floor(total / count);
    const long = total % count;
    return index < long * (each + 1) ? Math.floor(index / (each + 1)) : long + Math.floor((index - long * (each + 1)) / Math.max(1, each));
  }

  #items(): HTMLElement[] {
    return [...this.children].filter((child): child is HTMLElement => child instanceof HTMLElement);
  }

  /** Places the blocks on the next frame. */
  #queueFrame(): void {
    if (this.#queued) return;
    this.#queued = true;
    const view = this.ownerDocument.defaultView;
    const later = view?.requestAnimationFrame?.bind(view) ?? ((run: () => void) => setTimeout(run, 0));
    later(() => {
      this.#queued = false;
      this.#place();
    });
  }

  #queue(): void {
    if (this.#queued) return;
    this.#queued = true;
    // A microtask runs before the browser paints, so blocks are placed in the same frame they appear in.
    queueMicrotask(() => {
      this.#queued = false;
      this.#place();
    });
  }

  /**
   * Sets the number of columns, then puts each block in its column and row. Rows are one pixel, so a row line is a distance from
   * the top, and each block starts a gap below the one before it. The place is worked out here rather than left to the browser,
   * because the browser moves one cursor down the whole grid and would leave gaps under short columns.
   */
  #place(): void {
    const count = this.#size.current();
    this.style.gridTemplateColumns = `repeat(${count}, minmax(0, 1fr))`;
    this.style.gridAutoRows = '1px';
    // The gap is in where each block starts, so the grid adds none of its own. The gap's class is important, so this is too.
    this.style.removeProperty('row-gap');
    const gap = Number.parseFloat(getComputedStyle(this).rowGap) || 0;
    this.style.setProperty('row-gap', '0px', 'important');
    const items = this.#items();
    const before = this.#move(items);
    // How far down the next block of each column starts. Rounded only where a block is put, so a long column does not drift from
    // where the browser had it before, as a page drawn on a server first shows it (issue 421).
    const ends: number[] = Array.from({ length: count }, () => 0);
    const placed: number[] = [];
    items.forEach((item, index) => {
      const { height } = item.getBoundingClientRect();
      const column = this.#columnOf(index, items.length, ends);
      placed.push(column);
      const start = ends[column] ?? 0;
      item.style.gridColumn = `${column + 1}`;
      item.style.gridRow = `${Math.round(start) + 1} / span ${Math.max(1, Math.ceil(height))}`;
      ends[column] = start + height + gap;
    });
    before?.();
    const now = `${count}:${placed.join()}`;
    // Told when the places change, never for the first placing.
    if (this.#placed !== undefined && this.#placed !== now) this.raise('arrange', { columns: count });
    this.#placed = now;
  }

  #placed: string | undefined;

  /**
   * With `motion: move`, notes where each block stands and gives back what slides it from there to its new place, over the
   * brand's quick motion. A person who asked for less motion sees it in its new place at once. Only `transform` is moved.
   */
  #move(items: readonly HTMLElement[]): (() => void) | undefined {
    if (this.#placed === undefined || this.getAttribute('motion') !== 'move' || typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const from = items.map(item => item.getBoundingClientRect());
    return () => {
      const style = getComputedStyle(this);
      const written = style.getPropertyValue('--motion-quick').trim();
      const duration = Number.parseFloat(written) * (written.endsWith('ms') ? 1 : 1000) || 0;
      items.forEach((item, index) => {
        const to = item.getBoundingClientRect();
        const x = from[index]!.left - to.left;
        const y = from[index]!.top - to.top;
        if ((x !== 0 || y !== 0) && duration > 0) item.animate?.([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration, easing: 'ease-out' });
      });
    };
  }
}

reflect(IrMasonry);
