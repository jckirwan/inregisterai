import { IrBlock, reflect } from './base.ts';

/**
 * Each name and value is a flex item. On a narrow block a value wraps under its name. On a wide one the name is a fixed column and the
 * value takes the rest, unless `nameplace` is `above`, which keeps each name over its value at every width. A rule separates the rows.
 */
const PLACES = ['beside', 'above', 'inline', 'fit'] as const;
/** Where a value goes. Inline is beside its name however narrow the block is, so a long word breaks rather than scroll the page sideways. */
const PLACE_CLASSES: Readonly<Record<(typeof PLACES)[number], string>> = {
  beside: 'ir:@md:ir-terms-beside',
  above: '',
  inline: 'ir:ir-terms-beside ir:[&>*]:[overflow-wrap:anywhere]',
  // Each name only as wide as its own words, its value in the rest of the line. A break the block adds after each pair starts the
  // next name on a line of its own, since no width of the parts would do that for every length of name. A long name wraps.
  fit: 'ir:ir-terms-fit ir:[&>*]:[overflow-wrap:anywhere]',
};
const EMPHASES = ['names', 'values'] as const;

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
    // The room above and below each pair, a step of the space scale in place of step 3.
    const gap = this.scaleStep('gap', '');
    this.style.setProperty('--ir-term-room', gap === '' ? '' : `var(--space-${gap})`);
    // With the values leading, names are muted and regular, and values in the ink colour.
    const quiet = this.choice('emphasis', EMPHASES, 'names') === 'values' ? 'ir:ir-terms-quiet' : '';
    this.paint(`ir:@container ir:flex ir:min-w-0 ir:flex-wrap ir:font-ir-body ir:text-ir-size-body ir:ir-terms ${PLACE_CLASSES[this.choice('nameplace', PLACES, 'beside')]} ${quiet}`.replace(/\s+/g, ' ').trim());
    this.#pair();
    this.watchChildren(() => this.#pair());
  }
}

reflect(IrTermList);
