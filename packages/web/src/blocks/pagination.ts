import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { blockTag } from './register.ts';

/**
 * A bulleted list drawn as one line of square ghost links, wrapping when there is no room. The page being shown has an edge
 * in the text colour and is semibold. Every link has a clear edge of the same width, so nothing moves when the page changes.
 */
const PAGES =
  "[&_ul]:list-[''] [&_ul]:flex-row [&_ul]:flex-wrap [&_ul]:items-center [&_ul]:gap-ir-1 [&_ul]:ps-0 [&_a]:inline-flex [&_a]:min-h-[2.25rem] [&_a]:min-w-[2.25rem] [&_a]:items-center [&_a]:justify-center [&_a]:gap-ir-1 [&_a]:rounded-ir-control [&_a]:border-(length:--rule-width) [&_a]:border-solid [&_a]:border-transparent [&_a]:px-ir-2 [&_a]:text-ir-size-small [&_a]:font-medium [&_a]:text-ir-ink [&_a]:no-underline [&_a]:ir-motion-colour [&_a:hover]:bg-ir-highlight [&_a:focus-visible]:bg-ir-highlight [&_a[aria-current=page]]:border-ir-ink [&_a[aria-current=page]]:font-semibold [&_a[aria-current=page]]:text-ir-ink";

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
 * It is a `region` that is a navigation, holding a `list`. The label names the navigation, such as "Pages".
 * With no label nothing is drawn.
 */
export class IrPagination extends IrBlock {
  static readonly observedAttributes = ['label', 'current'] as const;

  declare label: string;
  declare current: string;

  #region: HTMLElement | undefined;
  #list: HTMLElement | undefined;
  #watch: MutationObserver | undefined;

  /** Builds the navigation once, and moves the links the page gave into its list. */
  #build(): HTMLElement {
    const region = document.createElement(blockTag('region'));
    region.setAttribute('kind', 'navigation');
    const list = document.createElement(blockTag('list'));
    list.classList.add(...PAGES.split(' '));
    list.append(...this.childNodes);
    region.append(list);
    this.#region = region;
    this.#list = list;
    return region;
  }

  /** Marks the link in the `current` place. A link draws its own anchor a moment after it arrives, so this waits for it. */
  #markCurrent(): void {
    const links = [...(this.#list?.querySelectorAll(blockTag('link')) ?? [])];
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

  disconnectedCallback(): void {
    this.#watch?.disconnect();
  }

  protected override update(): void {
    this.paint('block min-w-0');
    const region = this.#region ?? this.#build();
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      region.remove();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    if (region.parentElement !== this) this.append(region);
    region.setAttribute('label', label);
    this.#markCurrent();
    queueMicrotask(() => this.#markCurrent());
    // A link that draws its words again loses its chevron, so the chevrons are checked whenever the links change.
    if (this.#watch === undefined && typeof MutationObserver === 'function' && this.#list !== undefined) {
      this.#watch = new MutationObserver(() => this.#markCurrent());
      this.#watch.observe(this.#list, { childList: true, subtree: true });
    }
  }
}

reflect(IrPagination);
