import { SizeWatch, gridColumnClasses, readColumns } from '../responsive.ts';
import { IrBlock, reflect } from './base.ts';

const MINS = ['regular', 'wide', 'full'] as const;

const MIN_CLASSES: Readonly<Record<(typeof MINS)[number], string>> = {
  regular: 'ir-grid-columns',
  wide: 'ir-grid-columns-wide',
  full: 'ir-grid-columns-full',
};

/**
 * `ir-columns`: lays blocks out in equal columns. Props: `min`, `columns`. Slot: `items` (its children).
 *
 * With `columns`, the number of columns is written the Tailwind way. It follows the screen (`"1 md:2 xl:3"`, drawn with
 * Tailwind's own classes), the nearest container (`"1 @md:2"`), or a named container (`"1 @3xl/page:2"`).
 * Without it, there are as many columns as the box allows, and `min` says how wide a column must be before another
 * fits beside it: Tailwind's container sizes `3xs` (regular) and `xs` (wide). With `full`, every block takes the whole width.
 */
export class IrColumns extends IrBlock {
  static readonly observedAttributes = ['min', 'columns', 'gap', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare min: string;
  declare columns: string;
  declare gap: string;

  readonly #size = new SizeWatch(this, () => this.#follow());
  #following = false;

  disconnectedCallback(): void {
    this.#size.stop();
  }

  protected override update(): void {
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
    this.paint(`grid min-w-0 ${this.space(['gap']) || 'gap-ir-4'} *:min-w-0 ${layout} ${this.space(['padding', 'paddinginline', 'paddingblock'])}`);
  }

  #follow(): void {
    if (this.#following) this.style.gridTemplateColumns = `repeat(${this.#size.current()}, minmax(0, 1fr))`;
  }
}

reflect(IrColumns);
