import { SizeWatch, gridColumnClasses, readColumns } from '../responsive.ts';
import { IrBlock, reflect } from './base.ts';
import { listed } from './listed.ts';
import { areas, CELLS, fills, flexes, FLEXES, readSpans } from './spans.ts';

const MINS = ['regular', 'wide', 'full'] as const;

const MIN_CLASSES: Readonly<Record<(typeof MINS)[number], string>> = {
  regular: 'ir:ir-grid-columns',
  wide: 'ir:ir-grid-columns-wide',
  full: 'ir:ir-grid-columns-full',
};

/** As many columns as fit, each at least the step's width, and never wider than the room. */
const LEAST = 'ir:grid-cols-[repeat(auto-fill,minmax(min(var(--ir-least-column),100%),1fr))]';

/** The splits of one of seven, the fifths, quarters, thirds and halves, the splits of a twelve column grid, and a side column of a set width at either end. */
const PROPORTIONS = ['1:1', '1:2', '1:3', '1:4', '2:1', '3:1', '4:1', '3:9', '4:8', '5:7', '6:6', '7:5', '8:4', '9:3', '3:4', '4:3', 'side:rest', 'rest:side'] as const;
type Proportion = (typeof PROPORTIONS)[number];

/** How many of twelve columns the first block spans in each split of a twelve column grid. The second spans the rest. */
const SPANS: Partial<Record<Proportion, number>> = { '3:9': 3, '4:8': 4, '5:7': 5, '6:6': 6, '7:5': 7, '8:4': 8, '9:3': 9 };

/**
 * What the two columns of a proportion take. The block writes it in `--ir-split`, so no proportion needs a rule of its own.
 * A split of a twelve column grid draws all twelve and names each block's part, so a part holds the gaps inside it whatever
 * the gap is, by screen too. `side` is how wide a side column is.
 */
function tracks(proportion: Proportion, side: string): string {
  const span = SPANS[proportion];
  if (span !== undefined) return `[ir-a-start] repeat(${span},minmax(0,1fr)) [ir-a-end ir-b-start] repeat(${12 - span},minmax(0,1fr)) [ir-b-end]`;
  const [first, second] = proportion.split(':').map(share => (share === 'side' ? side : share === 'rest' ? '1fr' : `${share}fr`));
  return `minmax(0,${first}) minmax(0,${second})`;
}

/** The screen sizes two columns in a proportion may start to sit side by side at: Tailwind's breakpoints. */
const SPLITS = ['sm', 'md', 'lg', 'xl', '2xl'] as const;
type Split = (typeof SPLITS)[number];

/** Side by side from the screen size `split` names, one column below it. Each class is written out so Tailwind finds it. */
const SPLIT_CLASSES: Readonly<Record<Split, string>> = {
  sm: 'ir:grid-cols-1 ir:sm:grid-cols-(--ir-split)',
  md: 'ir:grid-cols-1 ir:md:grid-cols-(--ir-split)',
  lg: 'ir:grid-cols-1 ir:lg:grid-cols-(--ir-split)',
  xl: 'ir:grid-cols-1 ir:xl:grid-cols-(--ir-split)',
  '2xl': 'ir:grid-cols-1 ir:2xl:grid-cols-(--ir-split)',
};

const STICKS = ['none', 'first', 'last'] as const;

/**
 * The column that stays in view while the columns sit side by side. It stays in the page's own layer and holds just below any
 * sticky bar at the top of the page, which tells the page its height in `--ir-bar-top`. The class reads it through
 * `--ir-stick-top`, set on the columns element itself, so a site's own class of the same name never reads the bar's height.
 */
const STICK_CLASSES: Readonly<Record<Split, Readonly<Record<(typeof STICKS)[number], string>>>> = {
  sm: {
    none: '',
    first: 'ir:sm:*:first:ir-kept',
    last: 'ir:sm:*:last:ir-kept',
  },
  md: {
    none: '',
    first: 'ir:md:*:first:ir-kept',
    last: 'ir:md:*:last:ir-kept',
  },
  lg: {
    none: '',
    first: 'ir:lg:*:first:ir-kept',
    last: 'ir:lg:*:last:ir-kept',
  },
  xl: {
    none: '',
    first: 'ir:xl:*:first:ir-kept',
    last: 'ir:xl:*:last:ir-kept',
  },
  '2xl': {
    none: '',
    first: 'ir:2xl:*:first:ir-kept',
    last: 'ir:2xl:*:last:ir-kept',
  },
};

/**
 * `ir-columns`: lays blocks out in columns. Props: `min`, `columns`, `proportions`, `sidewidth`, `split`, `stick`, `frame`, `gap`, `gapinline`, `gapblock`, `padding`,
 * `paddinginline`, `paddingblock`, `spans`, `rowspans`. Slot: `items` (its children).
 *
 * With `proportions` there are two columns in that proportion from the screen size `split` names (Tailwind's md when it is left
 * out) up, and one below it, and `min` and `columns` are not used. `stick` then keeps the first or the last column in view while
 * the other scrolls past it. With `side:rest` or `rest:side`, `sidewidth` names how wide the side column is. The check refuses `split` or `stick` without `proportions`, and `proportions` with `min` or `columns` (IR136).
 *
 * With `columns`, the number of columns is written the Tailwind way. It follows the screen (`"1 md:2 xl:3"`, drawn with
 * Tailwind's own classes), the nearest container (`"1 @md:2"`), or a named container (`"1 @3xl/page:2"`).
 * Without it, there are as many columns as the box allows, and `min` says how wide a column must be before another
 * fits beside it: Tailwind's container sizes `3xs` (regular) and `xs` (wide). With `full`, every block takes the whole width.
 *
 * `frame`, a step of the brand's frame scale, is the widest the columns grow; they stay centred. The space settings take a step,
 * or a step per screen such as `"5 lg:6"` (0040).
 */
export class IrColumns extends IrBlock {
  // It follows the page while it is on it, and lets go when it leaves, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  static readonly observedAttributes = ['min', 'columns', 'proportions', 'sidewidth', 'split', 'stick', 'frame', 'gap', 'gapinline', 'gapblock', 'padding', 'paddinginline', 'paddingblock', 'leastcolumn', 'spans', 'rowspans', 'list'] as const;

  declare min: string;
  declare columns: string;
  declare proportions: string;
  declare sidewidth: string;
  declare split: string;
  declare stick: string;
  declare frame: string;
  declare gap: string;

  readonly #size = new SizeWatch(this, () => this.#follow());
  #following = false;

  disconnectedCallback(): void {
    this.#gaps?.disconnect();
    this.#size.stop();
  }

  /** Whether items carry a cell of their own now, so they are cleared when the spans go. */
  #celled = false;

  /** Gives each item its cell at every screen size, or takes them all away. */
  #cells(): void {
    const pattern = readSpans(this.getAttribute('spans') ?? '');
    if (pattern === undefined && !this.#celled) return;
    const items = [...this.children].filter((child): child is HTMLElement => child instanceof HTMLElement);
    const lines = pattern !== undefined && fills(pattern) ? flexes(pattern, items.length) : undefined;
    items.forEach((item, index) => {
      FLEXES.forEach(([flex, before], size) => {
        const made = lines?.[index]?.[size];
        if (made === undefined) {
          if (item.style.getPropertyValue(flex) !== '') for (const name of [flex, before]) item.style.removeProperty(name);
          return;
        }
        if (item.style.getPropertyValue(flex) !== made[0]) item.style.setProperty(flex, made[0]);
        if (item.style.getPropertyValue(before) !== made[1]) item.style.setProperty(before, made[1]);
      });
    });
    const rows = (this.getAttribute('rowspans') ?? '').split(/\s+/).map(Number).map(one => (Number.isInteger(one) && one >= 1 && one <= 12 ? one : 1));
    const cells = pattern === undefined || lines !== undefined ? [] : areas(pattern, rows, items.length);
    items.forEach((item, index) => {
      CELLS.forEach((name, size) => {
        const area = cells[index]?.[size];
        if (area === undefined) item.style.removeProperty(name);
        else if (item.style.getPropertyValue(name) !== area) item.style.setProperty(name, area);
      });
    });
    this.#celled = pattern !== undefined;
  }

  #gaps: ResizeObserver | undefined;

  /** The line's gap, which a number of twelfths among `auto` and `grow` items is worked out with. It may change with the screen. */
  #gap(): void {
    const set = (): void => {
      const gap = getComputedStyle(this).columnGap;
      const px = gap.endsWith('px') ? gap : '0px';
      if (this.style.getPropertyValue('--ir-span-gap') !== px) this.style.setProperty('--ir-span-gap', px);
    };
    queueMicrotask(set);
    if (typeof ResizeObserver !== 'function') return;
    this.#gaps ??= new ResizeObserver(() => requestAnimationFrame(set));
    this.#gaps.observe(this);
  }

  /** The frame step's classes: no wider than the step, centred in the room it is given. Nothing when no step is named. */
  #frame(): string {
    const step = this.scaleStep('frame', '');
    return step === '' ? '' : `ir:mx-auto ir:w-full ir-frame-${step}`;
  }

  protected override update(): void {
    if (this.hasAttribute('list')) this.watchChildren(() => this.update());
    listed(this, this.flag('list'));
    const proportions = PROPORTIONS.find(one => one === this.getAttribute('proportions'));
    // In a bar it takes the line, as a row does: rows inside measure nothing of their own, so it would have no width to give them.
    const own = `${this.space(['gap']) || 'ir:gap-ir-4'} ${this.space(['gapinline', 'gapblock'])} ir:*:min-w-0 ir:[ir-bar>&]:w-full`;
    const around = `${this.#frame()} ${this.space(['padding', 'paddinginline', 'paddingblock'])}`;
    const spans = this.getAttribute('spans') ?? '';
    this.#cells();
    if (spans !== '' && readSpans(spans) === undefined) console.warn(`InRegisterAi: columns cannot read the spans ${JSON.stringify(spans)}. Write one for each item in twelfths, such as "8 4" or "12,md:8 12,md:4".`);
    else if (spans !== '' && proportions === undefined) {
      this.#size.stop();
      this.#following = false;
      this.style.gridTemplateColumns = '';
      this.style.removeProperty('--ir-split');
      this.watchChildren(() => {
        this.#cells();
        listed(this, this.flag('list'));
      });
      const pattern = readSpans(spans);
      const lines = pattern !== undefined && fills(pattern);
      this.paint(`${lines ? 'ir:flex ir:flex-wrap ir:ir-fills' : 'ir:grid ir:ir-cells'} ir:min-w-0 ${own} ${around}`);
      if (lines) this.#gap();
      return;
    }
    if (proportions !== undefined) {
      this.#size.stop();
      this.#following = false;
      this.style.gridTemplateColumns = '';
      // The brand's side column width, which is its side bar's unless it says, or a step of the maxwidth scale is named.
      const wide = this.looks(['sidewidth']);
      this.style.setProperty('--ir-split', tracks(proportions, wide === '' ? 'var(--side-column-width)' : 'var(--ir-side)'));
      const split = this.choice('split', SPLITS, 'md');
      // A twelve column split has its own one column, with the names its blocks are placed by.
      const sides = SPANS[proportions] === undefined ? SPLIT_CLASSES[split] : SPLIT_CLASSES[split].replace('ir:grid-cols-1', 'ir:ir-spans');
      this.paint(`ir:grid ir:min-w-0 ${own} ${sides} ${STICK_CLASSES[split][this.choice('stick', STICKS, 'none')]} ${around} ${wide}`);
      return;
    }
    const text = this.getAttribute('columns');
    const columns = text === null || text === '' ? undefined : readColumns(text);
    if (text !== null && text !== '' && columns === undefined) console.warn(`InRegisterAi: columns cannot read ${JSON.stringify(text)}. It fits as many columns as there is room for. Write it like "1 md:2 xl:3" or "1 @3xl/page:2".`);
    this.#size.stop();
    this.#following = false;
    this.style.gridTemplateColumns = '';
    const screen = columns === undefined ? undefined : gridColumnClasses(columns);
    if (columns !== undefined && screen === undefined) {
      // It follows a container: measured here, as a container query would.
      this.#following = true;
      this.#size.follow(columns);
      this.#follow();
    }
    // Left from proportions, which a change of setting took off.
    this.style.removeProperty('--ir-split');
    // `leastcolumn` is a step of the column scale, which a site adds to, in place of the two widths of `min` (0206).
    const least = this.space(['leastcolumn']);
    const fitted = least === '' ? MIN_CLASSES[this.choice('min', MINS, 'regular')] : `${LEAST} ${least}`;
    const layout = screen ?? (this.#following ? '' : fitted);
    this.paint(`ir:grid ir:min-w-0 ${own} ${layout} ${around}`);
  }

  #follow(): void {
    if (this.#following) this.style.gridTemplateColumns = `repeat(${this.#size.current()}, minmax(0, 1fr))`;
  }
}

reflect(IrColumns);
