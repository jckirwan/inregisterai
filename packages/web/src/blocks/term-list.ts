import { IrBlock, reflect } from './base.ts';

/**
 * Each name and value is a flex item. On a narrow block a value wraps under its name. On a wide one the name is a fixed column and the
 * value takes the rest, unless `nameplace` is `above`, which keeps each name over its value at every width. A rule separates the rows.
 */
const NAME = 'ir:[&>[data-ir-term]]:shrink-0 ir:[&>[data-ir-term]]:basis-full ir:[&>[data-ir-term]]:@md:basis-(--term-width) ir:[&>[data-ir-term]]:pe-ir-4 ir:[&>[data-ir-term]]:pt-ir-3 ir:[&>[data-ir-term]]:font-semibold ir:[&>[data-ir-term]]:text-ir-ink ir:[&>[data-ir-term]_p]:font-semibold ir:[&>[data-ir-term]_p]:text-ir-ink';
const VALUE = 'ir:[&>[data-ir-definition]]:min-w-0 ir:[&>[data-ir-definition]]:basis-full ir:[&>[data-ir-definition]]:@md:basis-[calc(100%-var(--term-width))] ir:[&>[data-ir-definition]]:pb-ir-3 ir:[&>[data-ir-definition]]:pt-ir-1 ir:[&>[data-ir-definition]]:@md:pt-ir-3 ir:[&>[data-ir-definition]]:text-ir-muted ir:[&>[data-ir-definition]_p]:text-ir-muted';
const LINE = 'ir:[&>[data-ir-term][data-ir-line]]:ir-rule ir:[&>[data-ir-definition][data-ir-line]]:@md:ir-rule';
const FIRST = 'ir:[&>[data-ir-term]:not([data-ir-line])]:pt-0 ir:[&>[data-ir-definition]:not([data-ir-line])]:@md:pt-0';
const PLACES = ['beside', 'above', 'inline', 'fit'] as const;
/**
 * Each name only as wide as its own words, its value in the rest of the line. A break the block adds after each pair starts the
 * next name on a line of its own, since no width of the parts would do that for every length of name. A long name wraps.
 */
const FIT = 'ir:[&>[data-ir-term]]:basis-auto ir:[&>[data-ir-term]]:max-w-3/5 ir:[&>[data-ir-term]]:pe-ir-2 ir:[&>[data-ir-term]]:pt-ir-3 ir:[&>[data-ir-term]]:pb-ir-3 ir:[&>[data-ir-term]]:font-semibold ir:[&>[data-ir-term]]:text-ir-ink ir:[&>[data-ir-term]_p]:font-semibold ir:[&>[data-ir-term]_p]:text-ir-ink ir:[&>[data-ir-definition]]:min-w-0 ir:[&>[data-ir-definition]]:grow ir:[&>[data-ir-definition]]:basis-0 ir:[&>[data-ir-definition]]:pt-ir-3 ir:[&>[data-ir-definition]]:pb-ir-3 ir:[&>[data-ir-definition]]:text-ir-muted ir:[&>[data-ir-definition]_p]:text-ir-muted ir:[&>[data-ir-term][data-ir-line]]:ir-rule ir:[&>[data-ir-definition][data-ir-line]]:ir-rule ir:[&>[data-ir-term]:not([data-ir-line])]:pt-0 ir:[&>[data-ir-definition]:not([data-ir-line])]:pt-0 ir:[&>[data-ir-break]]:h-0 ir:[&>[data-ir-break]]:basis-full ir:[&>*]:[overflow-wrap:anywhere]';
const EMPHASES = ['names', 'values'] as const;
/** The values lead: names muted and regular, values in the ink colour. */
const quietNames = (classes: string): string =>
  classes
    .replaceAll('[data-ir-term]]:font-semibold', '[data-ir-term]]:font-normal')
    .replaceAll('[data-ir-term]_p]:font-semibold', '[data-ir-term]_p]:font-normal')
    .replaceAll('[data-ir-term]]:text-ir-ink', '[data-ir-term]]:text-ir-muted')
    .replaceAll('[data-ir-term]_p]:text-ir-ink', '[data-ir-term]_p]:text-ir-muted')
    .replaceAll('[data-ir-definition]]:text-ir-muted', '[data-ir-definition]]:text-ir-ink')
    .replaceAll('[data-ir-definition]_p]:text-ir-muted', '[data-ir-definition]_p]:text-ir-ink');
/** A name beside its value however narrow the block is. A long word breaks rather than scroll the page sideways. */
const beside = (classes: string): string => {
  const narrow = ['ir:[&>[data-ir-term]]:basis-full', 'ir:[&>[data-ir-definition]]:basis-full', 'ir:[&>[data-ir-definition]]:pt-ir-1'];
  return `${classes.split(' ').filter(one => !narrow.includes(one)).join(' ').replaceAll(':@md:', ':')} ir:[&>*]:[overflow-wrap:anywhere]`;
};
/** The classes without what a wide block adds, which is all that sets a name beside its value. */
const stacked = (classes: string): string => classes.split(' ').filter(one => !one.includes(':@md:')).join(' ');

/**
 * The classes the settings above make, written whole so Tailwind's scan finds each one:
 * ir:[&>[data-ir-term]]:font-normal ir:[&>[data-ir-term]_p]:font-normal ir:[&>[data-ir-term]]:text-ir-muted ir:[&>[data-ir-term]_p]:text-ir-muted
 * ir:[&>[data-ir-definition]]:text-ir-ink ir:[&>[data-ir-definition]_p]:text-ir-ink
 * ir:[&>[data-ir-term]]:basis-(--term-width) ir:[&>[data-ir-definition]]:basis-[calc(100%-var(--term-width))] ir:[&>[data-ir-definition]]:pt-ir-3
 * ir:[&>[data-ir-term][data-ir-line]]:ir-rule ir:[&>[data-ir-definition][data-ir-line]]:ir-rule
 * ir:[&>[data-ir-term]:not([data-ir-line])]:pt-0 ir:[&>[data-ir-definition]:not([data-ir-line])]:pt-0
 * ir:[&>[data-ir-term]]:pt-(--ir-term-room) ir:[&>[data-ir-definition]]:pt-(--ir-term-room) ir:[&>[data-ir-definition]]:pb-(--ir-term-room)
 * ir:[&>[data-ir-term]]:pb-(--ir-term-room)
 */
/**
 * `ir-term-list`: pairs of a name and its value. Props: `nameplace`, `emphasis`, `gap`. Slots: `names` and `values`. Children: `free`.
 *
 * The first block in `names` goes with the first block in `values`, and so on. The block does not move them. It marks each name with the
 * role `term` and each value with the role `definition`, and puts each pair next to each other with a flex order, so a framework that owns
 * the children can add, remove and reorder them. A name and a value are told apart by the slot they were given (`data-ir-slot`).
 */
export class IrTermList extends IrBlock {
  static readonly observedAttributes = ['nameplace', 'emphasis', 'gap'] as const;

  declare nameplace: string;

  /** Marks each name and value, and gives each pair its place. With `fit`, each pair is followed by a break. */
  #pair(fit = this.getAttribute('nameplace') === 'fit'): void {
    const given = (slot: string): HTMLElement[] => [...this.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.dataset.irSlot === slot);
    const mark = (child: HTMLElement, kind: 'term' | 'definition', index: number): void => {
      const order = String(index * (fit ? 3 : 2) + (kind === 'term' ? 0 : 1));
      if (child.getAttribute('role') !== kind) child.setAttribute('role', kind);
      if (child.getAttribute(`data-ir-${kind}`) === null) child.setAttribute(`data-ir-${kind}`, '');
      if (child.style.order !== order) child.style.setProperty('order', order, 'important');
      if (index > 0) child.setAttribute('data-ir-line', '');
      else child.removeAttribute('data-ir-line');
    };
    const names = given('names');
    names.forEach((child, index) => mark(child, 'term', index));
    given('values').forEach((child, index) => mark(child, 'definition', index));
    // One break between one pair and the next, at the end of the children, where a framework's own are not disturbed.
    const breaks = [...this.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.hasAttribute('data-ir-break'));
    const wanted = fit ? Math.max(0, names.length - 1) : 0;
    for (const extra of breaks.splice(wanted)) extra.remove();
    while (breaks.length < wanted) {
      const made = this.appendChild(document.createElement('i'));
      made.setAttribute('data-ir-break', '');
      made.setAttribute('aria-hidden', 'true');
      breaks.push(made);
    }
    breaks.forEach((one, index) => {
      const order = String(index * 3 + 2);
      if (one.style.order !== order) one.style.setProperty('order', order, 'important');
    });
  }

  protected override update(): void {
    const written = `${NAME} ${VALUE} ${LINE} ${FIRST}`;
    const place = this.choice('nameplace', PLACES, 'beside');
    const plain = place === 'fit' ? FIT : written;
    let rows = this.choice('emphasis', EMPHASES, 'names') === 'values' ? quietNames(plain) : plain;
    // The room above and below each pair, a step of the space scale in place of step 3.
    const gap = this.scaleStep('gap', '');
    this.style.setProperty('--ir-term-room', gap === '' ? '' : `var(--space-${gap})`);
    if (gap !== '') rows = rows.replaceAll(':pt-ir-3', ':pt-(--ir-term-room)').replaceAll(':pb-ir-3', ':pb-(--ir-term-room)');
    this.paint(`ir:@container ir:flex ir:min-w-0 ir:flex-wrap ir:font-ir-body ir:text-ir-size-body ${place === 'above' ? stacked(rows) : place === 'inline' ? beside(rows) : rows}`);
    this.#pair();
    this.watchChildren(() => this.#pair());
  }
}

reflect(IrTermList);
