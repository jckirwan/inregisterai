import { IrBlock, reflect } from './base.ts';

const KINDS = ['plain', 'numbered'] as const;

/**
 * `ir-list`: a list of items, numbered or not. Prop: `kind`. Slot: `items` (its children). Children: `free`.
 *
 * The block is the list. It carries `role="list"` and gives each block it was given `role="listitem"` where it already stands,
 * so a screen reader says how many items there are, and nothing is moved. A framework that owns the children can add, remove
 * and reorder them. A marker comes from each item showing as a list item.
 */
export class IrList extends IrBlock {
  static readonly observedAttributes = ['kind'] as const;

  declare kind: string;

  /** Gives every child its role. */
  #mirror(): void {
    for (const child of this.children) {
      if (child instanceof HTMLElement && child.getAttribute('role') !== 'listitem') child.setAttribute('role', 'listitem');
    }
  }

  protected override update(): void {
    const numbered = this.choice('kind', KINDS, 'plain') === 'numbered';
    this.paint(
      `flex min-w-0 flex-col gap-ir-1 ps-ir-5 font-ir-body text-ir-size-body leading-[1.6] text-ir-ink marker:text-ir-muted [&>*]:list-item! ${numbered ? 'list-decimal' : 'list-disc'}`,
    );
    this.setAttribute('role', 'list');
    this.#mirror();
    this.watchChildren(() => this.#mirror());
  }
}

reflect(IrList);
