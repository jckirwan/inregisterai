import { IrBlock, reflect } from './base.ts';

/**
 * Each name and value is a flex item. On a narrow block a value wraps under its name. On a wide one the name is a fixed column and the
 * value takes the rest. A rule separates the rows.
 */
const NAME = '[&>[data-ir-term]]:shrink-0 [&>[data-ir-term]]:basis-full [&>[data-ir-term]]:@md:basis-(--term-width) [&>[data-ir-term]]:pe-ir-4 [&>[data-ir-term]]:pt-ir-3 [&>[data-ir-term]]:font-semibold [&>[data-ir-term]]:text-ir-ink [&>[data-ir-term]_p]:font-semibold [&>[data-ir-term]_p]:text-ir-ink';
const VALUE = '[&>[data-ir-definition]]:min-w-0 [&>[data-ir-definition]]:basis-full [&>[data-ir-definition]]:@md:basis-[calc(100%-var(--term-width))] [&>[data-ir-definition]]:pb-ir-3 [&>[data-ir-definition]]:pt-ir-1 [&>[data-ir-definition]]:@md:pt-ir-3 [&>[data-ir-definition]]:text-ir-muted [&>[data-ir-definition]_p]:text-ir-muted';
const LINE = '[&>[data-ir-term][data-ir-line]]:ir-rule [&>[data-ir-definition][data-ir-line]]:@md:ir-rule';
const FIRST = '[&>[data-ir-term]:not([data-ir-line])]:pt-0 [&>[data-ir-definition]:not([data-ir-line])]:@md:pt-0';

/**
 * `ir-term-list`: pairs of a name and its value. Slots: `names` and `values`. Children: `free`.
 *
 * The first block in `names` goes with the first block in `values`, and so on. The block does not move them. It marks each name with the
 * role `term` and each value with the role `definition`, and puts each pair next to each other with a flex order, so a framework that owns
 * the children can add, remove and reorder them. A name and a value are told apart by the slot they were given (`data-ir-slot`).
 */
export class IrTermList extends IrBlock {
  static readonly observedAttributes = [] as const;

  /** Marks each name and value, and gives each pair its place. */
  #pair(): void {
    const given = (slot: string): HTMLElement[] => [...this.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.dataset.irSlot === slot);
    const mark = (child: HTMLElement, kind: 'term' | 'definition', index: number): void => {
      const order = String(index * 2 + (kind === 'term' ? 0 : 1));
      if (child.getAttribute('role') !== kind) child.setAttribute('role', kind);
      if (child.getAttribute(`data-ir-${kind}`) === null) child.setAttribute(`data-ir-${kind}`, '');
      if (child.style.order !== order) child.style.setProperty('order', order, 'important');
      if (index > 0) child.setAttribute('data-ir-line', '');
      else child.removeAttribute('data-ir-line');
    };
    given('names').forEach((child, index) => mark(child, 'term', index));
    given('values').forEach((child, index) => mark(child, 'definition', index));
  }

  protected override update(): void {
    this.paint(`@container flex min-w-0 flex-wrap font-ir-body text-ir-size-body ${NAME} ${VALUE} ${LINE} ${FIRST}`);
    this.#pair();
    this.watchChildren(() => this.#pair());
  }
}

reflect(IrTermList);
