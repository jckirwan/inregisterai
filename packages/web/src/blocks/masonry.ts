import { ownValue } from '../own.ts';
import { SizeWatch, readColumns } from '../responsive.ts';
import { IrBlock, reflect } from './base.ts';

/** The old names of a gap, until the check refuses them (0024). They mean steps 2, 4 and 5 of the space scale. */
const OLD_GAPS: Readonly<Record<string, string>> = { small: '2', regular: '4', large: '5' };

const FILLS = ['shortest', 'in-turn'] as const;

/**
 * `ir-masonry`: blocks of different heights in columns, each column packed close, like a wall of bricks.
 * Props: `columns`, `gap`, `fill`. Slot: `items`.
 *
 * `columns` is written the Tailwind way. It follows the screen (`"1 md:2 xl:3"`), the nearest container (`"1 @md:2"`),
 * or a named container (`"1 @3xl/page:2 @6xl/page:3"`). A container is any node marked with `container` in a page or composite.
 *
 * It is a real CSS grid. Each block takes as many one-pixel rows as it is tall, so blocks pack under each other without gaps.
 * The blocks stay in the order they were given, so keyboard and screen reader order is the page's order.
 * `fill` says where the next block goes: `shortest` puts it in the column that ends highest, `in-turn` puts it in the next
 * column along, starting again at the first, the way most masonry libraries do.
 */
export class IrMasonry extends IrBlock {
  // It follows the page while it is on it, and lets go when it leaves, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  static readonly observedAttributes = ['columns', 'gap', 'fill', 'padding', 'paddinginline', 'paddingblock'] as const;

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
    const named = this.scaleStep('gap', '4');
    const gap = ownValue(OLD_GAPS, named) ?? named;
    // Rows stay their natural height until the blocks are measured, so a page drawn on a server, or before this runs, still reads well.
    this.paint(`ir:grid ir:min-w-0 ir:items-start ir-gap-x-${gap} ${this.space(['padding', 'paddinginline', 'paddingblock'])}`);
    // Placing the blocks changes the sizes this watches, so a size change is answered on the next frame. Answered inside
    // the observer's own turn, it would make the observer fire again in the same frame ("ResizeObserver loop").
    this.#watch ??= new ResizeObserver(() => this.#queueFrame());
    this.#watch.disconnect();
    this.#watch.observe(this);
    for (const item of this.#items()) this.#watch.observe(item);
    this.#queue();
    // A block the page adds, removes or moves is placed again.
    this.watchChildren(() => this.update());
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
   * Sets the number of columns, then puts each block in its column and row. Each block takes as many one-pixel rows
   * as it is tall, plus the gap. The place is worked out here rather than left to the browser, because the browser moves
   * one cursor down the whole grid and would leave gaps under short columns.
   */
  #place(): void {
    const count = this.#size.current();
    this.style.gridTemplateColumns = `repeat(${count}, minmax(0, 1fr))`;
    this.style.gridAutoRows = '1px';
    const gap = Number.parseFloat(getComputedStyle(this).columnGap) || 0;
    const inTurn = this.choice('fill', FILLS, 'shortest') === 'in-turn';
    // The first free row line in each column.
    const ends: number[] = Array.from({ length: count }, () => 1);
    this.#items().forEach((item, index) => {
      const rows = Math.max(1, Math.ceil(item.getBoundingClientRect().height + gap));
      const column = inTurn ? index % count : ends.indexOf(Math.min(...ends));
      const start = ends[column] ?? 1;
      item.style.gridColumn = `${column + 1}`;
      item.style.gridRow = `${start} / span ${rows}`;
      ends[column] = start + rows;
    });
  }
}

reflect(IrMasonry);
