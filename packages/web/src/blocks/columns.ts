import { SizeWatch, gridColumnClasses, readColumns } from '../responsive.ts';
import { IrBlock, reflect } from './base.ts';

const MINS = ['regular', 'wide', 'full'] as const;

const MIN_CLASSES: Readonly<Record<(typeof MINS)[number], string>> = {
  regular: 'ir:ir-grid-columns',
  wide: 'ir:ir-grid-columns-wide',
  full: 'ir:ir-grid-columns-full',
};

const PROPORTIONS = ['1:1', '1:2', '1:3', '2:1', '3:1'] as const;

/** Two columns in a fixed proportion, side by side from Tailwind's md screen width, one column below it. */
const PROPORTION_CLASSES: Readonly<Record<(typeof PROPORTIONS)[number], string>> = {
  '1:1': 'ir:grid-cols-1 ir:md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]',
  '1:2': 'ir:grid-cols-1 ir:md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]',
  '1:3': 'ir:grid-cols-1 ir:md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]',
  '2:1': 'ir:grid-cols-1 ir:md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
  '3:1': 'ir:grid-cols-1 ir:md:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]',
};

const STICKS = ['none', 'first', 'last'] as const;

/**
 * The column that stays in view while the columns sit side by side. It stays in the page's own layer and holds just below any
 * sticky bar at the top of the page, which tells the page its height in `--ir-bar-top`. The class reads it through
 * `--ir-stick-top`, set on the columns element itself, so a site's own class of the same name never reads the bar's height.
 */
const STICK_CLASSES: Readonly<Record<(typeof STICKS)[number], string>> = {
  none: '',
  first: 'ir:md:*:first:sticky ir:md:*:first:self-start ir:md:*:first:top-(--ir-stick-top)',
  last: 'ir:md:*:last:sticky ir:md:*:last:self-start ir:md:*:last:top-(--ir-stick-top)',
};

/**
 * `ir-columns`: lays blocks out in columns. Props: `min`, `columns`, `proportions`, `stick`. Slot: `items` (its children).
 *
 * With `proportions` there are two columns in that proportion from Tailwind's md screen width up, and one below it, and `min` and
 * `columns` are not used. `stick` then keeps the first or the last column in view while the other scrolls past it.
 *
 * With `columns`, the number of columns is written the Tailwind way. It follows the screen (`"1 md:2 xl:3"`, drawn with
 * Tailwind's own classes), the nearest container (`"1 @md:2"`), or a named container (`"1 @3xl/page:2"`).
 * Without it, there are as many columns as the box allows, and `min` says how wide a column must be before another
 * fits beside it: Tailwind's container sizes `3xs` (regular) and `xs` (wide). With `full`, every block takes the whole width.
 */
export class IrColumns extends IrBlock {
  static readonly observedAttributes = ['min', 'columns', 'proportions', 'stick', 'gap', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare min: string;
  declare columns: string;
  declare proportions: string;
  declare stick: string;
  declare gap: string;

  readonly #size = new SizeWatch(this, () => this.#follow());
  #following = false;

  disconnectedCallback(): void {
    this.#size.stop();
  }

  protected override update(): void {
    const proportions = PROPORTIONS.find(one => one === this.getAttribute('proportions'));
    if (proportions !== undefined) {
      this.#size.stop();
      this.#following = false;
      this.style.gridTemplateColumns = '';
      this.style.setProperty('--ir-stick-top', 'var(--ir-bar-top, 0px)');
      this.paint(`ir:grid ir:min-w-0 ${this.space(['gap']) || 'ir:gap-ir-4'} ir:*:min-w-0 ${PROPORTION_CLASSES[proportions]} ${STICK_CLASSES[this.choice('stick', STICKS, 'none')]} ${this.space(['padding', 'paddinginline', 'paddingblock'])}`);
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
    const layout = screen ?? (this.#following ? '' : MIN_CLASSES[this.choice('min', MINS, 'regular')]);
    this.paint(`ir:grid ir:min-w-0 ${this.space(['gap']) || 'ir:gap-ir-4'} ir:*:min-w-0 ${layout} ${this.space(['padding', 'paddinginline', 'paddingblock'])}`);
  }

  #follow(): void {
    if (this.#following) this.style.gridTemplateColumns = `repeat(${this.#size.current()}, minmax(0, 1fr))`;
  }
}

reflect(IrColumns);
