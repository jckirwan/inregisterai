import { IrBlock, reflect } from './base.ts';

/** `plain` is the old name for `bullets`. It stays until the check refuses old step names (0024). */
const KINDS = ['bullets', 'numbered', 'bare', 'plain'] as const;

/**
 * `ir-list`: a list of items: bulleted, numbered or bare. Props: `kind`, and `size` (a step of the brand's size scale, body
 * when left out). Slot: `items` (its children). Children: `free`.
 *
 * The block is the list. It carries `role="list"` and gives each block it was given `role="listitem"` where it already stands,
 * so a screen reader says how many items there are, and nothing is moved. A framework that owns the children can add, remove
 * and reorder them. A marker comes from each item showing as a list item. A bare list keeps its role, so it is still a list.
 */
export class IrList extends IrBlock {
  static readonly observedAttributes = ['kind', 'size'] as const;

  declare kind: string;
  declare size: string;

  /** Gives every child its role. */
  #mirror(): void {
    for (const child of this.children) {
      if (child instanceof HTMLElement && child.getAttribute('role') !== 'listitem') child.setAttribute('role', 'listitem');
    }
  }

  protected override update(): void {
    const kind = this.choice('kind', KINDS, 'bullets');
    const numbered = kind === 'numbered';
    const marks = kind === 'bare' ? 'ir:[&>*]:list-none!' : `ir:ps-ir-5 ir:marker:text-ir-muted ir:[&>*]:list-item! ${numbered ? 'ir:list-decimal' : 'ir:list-disc'}`;
    const size = this.scaleStep('size', '');
    this.paint(`ir:flex ir:min-w-0 ir:flex-col ir:gap-ir-1 ir:font-ir-body ${size === '' ? 'ir:text-ir-size-body' : `ir-size-${size}`} ir:leading-[1.6] ir:text-ir-ink ${marks}`);
    this.setAttribute('role', 'list');
    this.#mirror();
    this.watchChildren(() => this.#mirror());
  }
}

reflect(IrList);
