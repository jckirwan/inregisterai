import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { blockTag } from './register.ts';

/**
 * One line of square ghost links, wrapping when there is no room. The page being shown has an edge
 * in the text colour and is semibold. Every link has a clear edge of the same width, so nothing moves when the page changes.
 */
const PAGES =
  "ir:flex ir:flex-row ir:flex-wrap ir:items-center ir:gap-ir-1 ir:[&_a]:inline-flex ir:[&_a]:min-h-(--row-height) ir:[&_a]:min-w-(--row-height) ir:[&_a]:items-center ir:[&_a]:justify-center ir:[&_a]:gap-ir-1 ir:[&_a]:rounded-ir-control ir:[&_a]:border-(length:--rule-width) ir:[&_a]:border-solid ir:[&_a]:border-transparent ir:[&_a]:px-ir-2 ir:[&_a]:text-ir-size-small ir:[&_a]:font-medium ir:[&_a]:text-ir-ink ir:[&_a]:no-underline ir:[&_a]:ir-motion-colour ir:[&_a:hover]:bg-ir-highlight ir:[&_a:focus-visible]:bg-ir-highlight ir:[&_a[aria-current=page]]:border-ir-ink ir:[&_a[aria-current=page]]:font-semibold ir:[&_a[aria-current=page]]:text-ir-ink";

/** A link that is not a plain number is previous or next, and carries a chevron beside its words. */
const NUMBER = /^\d+$/;

/**
 * `ir-pagination`: links to the other pages of a long list. Prop: `current`. Text slot: `label` (required). Slot: `items` (its children, `link` blocks).
 *
 * Its items are links, not buttons. Each page of a list has its own address, so a link works without script, can be opened in a
 * new tab, can be bookmarked and shared, and keeps the Back button honest. Use a button only for changing what is shown on
 * the same page with no new address, and that is not paging through pages.
 *
 * Give the links in order: previous, the pages, next. `current` is the place of the page being shown among them,
 * counted from 1. That link is marked with `aria-current="page"`. Leave out previous on the first page and next on the last.
 * The block is the navigation (`role="navigation"`), and the links stay where the page put them, so a framework can add, remove and
 * reorder them. The label names the navigation, such as "Pages". Children: `free`.
 * With no label nothing is drawn.
 */
export class IrPagination extends IrBlock {
  static readonly observedAttributes = ['label', 'current', 'tap'] as const;

  declare label: string;
  declare current: string;

  #words: MutationObserver | undefined;

  /** Marks the link in the `current` place. A link draws its own anchor a moment after it arrives, so this waits for it. */
  #markCurrent(): void {
    const links = [...this.querySelectorAll(blockTag('link'))];
    const place = this.count('current');
    links.forEach((link, index) => {
      const anchor = link.querySelector('a');
      if (anchor === null) return;
      if (place === index + 1) anchor.setAttribute('aria-current', 'page');
      else if (place !== undefined) anchor.removeAttribute('aria-current');
      this.#chevron(anchor, index, links.length);
    });
  }

  /** Gives previous a chevron before its words and next one after. The link draws its words again on a change, so this is safe to repeat. */
  #chevron(anchor: HTMLAnchorElement, index: number, total: number): void {
    const edge = index === 0 ? 'back' : index === total - 1 ? 'next' : undefined;
    const wanted = edge !== undefined && !NUMBER.test((anchor.textContent ?? '').trim());
    const there = anchor.querySelector('[data-ir-icon]');
    if (!wanted) {
      there?.remove();
      return;
    }
    if (there !== null) return;
    const icon = drawIcon(edge);
    if (edge === 'back') anchor.prepend(icon);
    else anchor.append(icon);
  }

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.paint('ir:hidden');
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    this.paint(`ir:min-w-0 ${PAGES}`);
    this.setAttribute('role', 'navigation');
    this.setAttribute('aria-label', label);
    this.#markCurrent();
    queueMicrotask(() => this.#markCurrent());
    // A link that draws its words again loses its chevron, so the chevrons are checked whenever the links change.
    if (this.#words === undefined && typeof MutationObserver === 'function') {
      this.#words = new MutationObserver(() => this.#markCurrent());
      this.#words.observe(this, { childList: true, subtree: true });
    }
  }
}

reflect(IrPagination);
