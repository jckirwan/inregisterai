import { SizeWatch, gridColumnClasses, readColumns } from '../responsive.ts';
import { IrBlock, reflect } from './base.ts';

const MINS = ['regular', 'wide', 'full'] as const;

const MIN_CLASSES: Readonly<Record<(typeof MINS)[number], string>> = {
  regular: 'ir:ir-grid-columns',
  wide: 'ir:ir-grid-columns-wide',
  full: 'ir:ir-grid-columns-full',
};

const PROPORTIONS = ['1:1', '1:2', '1:3', '2:1', '3:1', 'side:rest'] as const;
type Proportion = (typeof PROPORTIONS)[number];

/** The screen sizes two columns in a proportion may start to sit side by side at: Tailwind's breakpoints. */
const SPLITS = ['sm', 'md', 'lg', 'xl', '2xl'] as const;
type Split = (typeof SPLITS)[number];

/**
 * Two columns in a fixed proportion, side by side from the screen size `split` names, one column below it.
 * Every class is written out in full so Tailwind finds it when it reads this file.
 */
const PROPORTION_CLASSES: Readonly<Record<Split, Readonly<Record<Proportion, string>>>> = {
  sm: {
    '1:1': 'ir:grid-cols-1 ir:sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]',
    '1:2': 'ir:grid-cols-1 ir:sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]',
    '1:3': 'ir:grid-cols-1 ir:sm:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]',
    '2:1': 'ir:grid-cols-1 ir:sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
    '3:1': 'ir:grid-cols-1 ir:sm:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]',
    'side:rest': 'ir:grid-cols-1 ir:sm:grid-cols-[minmax(0,var(--sidebar-width))_minmax(0,1fr)]',
  },
  md: {
    '1:1': 'ir:grid-cols-1 ir:md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]',
    '1:2': 'ir:grid-cols-1 ir:md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]',
    '1:3': 'ir:grid-cols-1 ir:md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]',
    '2:1': 'ir:grid-cols-1 ir:md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
    '3:1': 'ir:grid-cols-1 ir:md:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]',
    'side:rest': 'ir:grid-cols-1 ir:md:grid-cols-[minmax(0,var(--sidebar-width))_minmax(0,1fr)]',
  },
  lg: {
    '1:1': 'ir:grid-cols-1 ir:lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]',
    '1:2': 'ir:grid-cols-1 ir:lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]',
    '1:3': 'ir:grid-cols-1 ir:lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]',
    '2:1': 'ir:grid-cols-1 ir:lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
    '3:1': 'ir:grid-cols-1 ir:lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]',
    'side:rest': 'ir:grid-cols-1 ir:lg:grid-cols-[minmax(0,var(--sidebar-width))_minmax(0,1fr)]',
  },
  xl: {
    '1:1': 'ir:grid-cols-1 ir:xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]',
    '1:2': 'ir:grid-cols-1 ir:xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]',
    '1:3': 'ir:grid-cols-1 ir:xl:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]',
    '2:1': 'ir:grid-cols-1 ir:xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
    '3:1': 'ir:grid-cols-1 ir:xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]',
    'side:rest': 'ir:grid-cols-1 ir:xl:grid-cols-[minmax(0,var(--sidebar-width))_minmax(0,1fr)]',
  },
  '2xl': {
    '1:1': 'ir:grid-cols-1 ir:2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]',
    '1:2': 'ir:grid-cols-1 ir:2xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]',
    '1:3': 'ir:grid-cols-1 ir:2xl:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]',
    '2:1': 'ir:grid-cols-1 ir:2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
    '3:1': 'ir:grid-cols-1 ir:2xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]',
    'side:rest': 'ir:grid-cols-1 ir:2xl:grid-cols-[minmax(0,var(--sidebar-width))_minmax(0,1fr)]',
  },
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
    first: 'ir:sm:*:first:sticky ir:sm:*:first:self-start ir:sm:*:first:top-(--ir-stick-top)',
    last: 'ir:sm:*:last:sticky ir:sm:*:last:self-start ir:sm:*:last:top-(--ir-stick-top)',
  },
  md: {
    none: '',
    first: 'ir:md:*:first:sticky ir:md:*:first:self-start ir:md:*:first:top-(--ir-stick-top)',
    last: 'ir:md:*:last:sticky ir:md:*:last:self-start ir:md:*:last:top-(--ir-stick-top)',
  },
  lg: {
    none: '',
    first: 'ir:lg:*:first:sticky ir:lg:*:first:self-start ir:lg:*:first:top-(--ir-stick-top)',
    last: 'ir:lg:*:last:sticky ir:lg:*:last:self-start ir:lg:*:last:top-(--ir-stick-top)',
  },
  xl: {
    none: '',
    first: 'ir:xl:*:first:sticky ir:xl:*:first:self-start ir:xl:*:first:top-(--ir-stick-top)',
    last: 'ir:xl:*:last:sticky ir:xl:*:last:self-start ir:xl:*:last:top-(--ir-stick-top)',
  },
  '2xl': {
    none: '',
    first: 'ir:2xl:*:first:sticky ir:2xl:*:first:self-start ir:2xl:*:first:top-(--ir-stick-top)',
    last: 'ir:2xl:*:last:sticky ir:2xl:*:last:self-start ir:2xl:*:last:top-(--ir-stick-top)',
  },
};

/**
 * `ir-columns`: lays blocks out in columns. Props: `min`, `columns`, `proportions`, `split`, `stick`, `frame`, `gap`, `gapinline`, `gapblock`, `padding`,
 * `paddinginline`, `paddingblock`. Slot: `items` (its children).
 *
 * With `proportions` there are two columns in that proportion from the screen size `split` names (Tailwind's md when it is left
 * out) up, and one below it, and `min` and `columns` are not used. `stick` then keeps the first or the last column in view while
 * the other scrolls past it. The check refuses `split` or `stick` without `proportions`, and `proportions` with `min` or `columns` (IR136).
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
  static readonly observedAttributes = ['min', 'columns', 'proportions', 'split', 'stick', 'frame', 'gap', 'gapinline', 'gapblock', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare min: string;
  declare columns: string;
  declare proportions: string;
  declare split: string;
  declare stick: string;
  declare frame: string;
  declare gap: string;

  readonly #size = new SizeWatch(this, () => this.#follow());
  #following = false;

  disconnectedCallback(): void {
    this.#size.stop();
  }

  /** The frame step's classes: no wider than the step, centred in the room it is given. Nothing when no step is named. */
  #frame(): string {
    const step = this.scaleStep('frame', '');
    return step === '' ? '' : `ir:mx-auto ir:w-full ir-frame-${step}`;
  }

  protected override update(): void {
    const proportions = PROPORTIONS.find(one => one === this.getAttribute('proportions'));
    // In a bar it takes the line, as a row does: rows inside measure nothing of their own, so it would have no width to give them.
    const own = `${this.space(['gap']) || 'ir:gap-ir-4'} ${this.space(['gapinline', 'gapblock'])} ir:*:min-w-0 ir:[ir-bar>&]:w-full`;
    const around = `${this.#frame()} ${this.space(['padding', 'paddinginline', 'paddingblock'])}`;
    if (proportions !== undefined) {
      this.#size.stop();
      this.#following = false;
      this.style.gridTemplateColumns = '';
      this.style.setProperty('--ir-stick-top', 'var(--ir-bar-top, 0px)');
      const split = this.choice('split', SPLITS, 'md');
      this.paint(`ir:grid ir:min-w-0 ${own} ${PROPORTION_CLASSES[split][proportions]} ${STICK_CLASSES[split][this.choice('stick', STICKS, 'none')]} ${around}`);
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
    this.style.removeProperty('--ir-stick-top');
    const layout = screen ?? (this.#following ? '' : MIN_CLASSES[this.choice('min', MINS, 'regular')]);
    this.paint(`ir:grid ir:min-w-0 ${own} ${layout} ${around}`);
  }

  #follow(): void {
    if (this.#following) this.style.gridTemplateColumns = `repeat(${this.#size.current()}, minmax(0, 1fr))`;
  }
}

reflect(IrColumns);
