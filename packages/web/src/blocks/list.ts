import { IrBlock, reflect } from './base.ts';

/** `plain` is the old name for `bullets`. It stays until the check refuses old step names (0024). */
const KINDS = ['bullets', 'numbered', 'bare', 'inline', 'plain'] as const;

/**
 * An inline list: the items run on in one line that wraps, each item's own blocks kept on one line, with the separator after
 * every item but the last. The separator is drawn by CSS from `--ir-separator`, with empty alternative text, so a screen
 * reader does not say it: the list already says how many items it has.
 */
const INLINE =
  'flex-row flex-wrap items-baseline gap-x-ir-2 gap-y-ir-1 [&>*]:list-none! [&>*]:inline-flex! [&>*]:items-baseline [&>*]:gap-x-ir-2 [&>*:not(:last-child)]:after:text-ir-muted [&>*:not(:last-child)]:after:content-(--ir-separator)';

/**
 * `ir-list`: a list of items: bulleted, numbered, bare or inline. Props: `kind`, and `size` (a step of the brand's size scale,
 * body when left out). Text slot: `separator`, shown between the items of an inline list. Slot: `items` (its children).
 * Children: `free`.
 *
 * The block is the list. It carries `role="list"` and gives each block it was given `role="listitem"` where it already stands,
 * so a screen reader says how many items there are, and nothing is moved. A framework that owns the children can add, remove
 * and reorder them. A marker comes from each item showing as a list item. A bare list keeps its role, so it is still a list.
 * An inline list puts its items in one line and its separator between them, never after the last; the check refuses a
 * separator on a list that is not inline (IR136).
 */
export class IrList extends IrBlock {
  static readonly observedAttributes = ['kind', 'size', 'separator'] as const;

  declare kind: string;
  declare size: string;
  declare separator: string;

  /** Gives every child its role. */
  #mirror(): void {
    for (const child of this.children) {
      if (child instanceof HTMLElement && child.getAttribute('role') !== 'listitem') child.setAttribute('role', 'listitem');
    }
  }

  protected override update(): void {
    const kind = this.choice('kind', KINDS, 'bullets');
    const numbered = kind === 'numbered';
    const marks = kind === 'inline' ? INLINE : kind === 'bare' ? 'flex-col [&>*]:list-none!' : `flex-col ps-ir-5 marker:text-ir-muted [&>*]:list-item! ${numbered ? 'list-decimal' : 'list-disc'}`;
    const size = this.scaleStep('size', '');
    this.paint(`flex min-w-0 ${kind === 'inline' ? '' : 'gap-ir-1'} font-ir-body ${size === '' ? 'text-ir-size-body' : `ir-size-${size}`} leading-[1.6] text-ir-ink ${marks}`);
    // The words go into a CSS string, so a quote or a backslash in them is escaped and cannot end it.
    const separator = kind === 'inline' ? (this.getAttribute('separator') ?? '') : '';
    if (separator === '') this.style.removeProperty('--ir-separator');
    else this.style.setProperty('--ir-separator', `"${separator.replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\A ')}" / ""`);
    this.setAttribute('role', 'list');
    this.#mirror();
    this.watchChildren(() => this.#mirror());
  }
}

reflect(IrList);
