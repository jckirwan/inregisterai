import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { blockTag } from './register.ts';

/**
 * A numbered list drawn as one line of links. The ancestors are muted and plain, and darker when hovered. The page being shown
 * is darker and medium weight, and is not drawn as a link. A chevron between them is drawn by the block and a screen reader skips it.
 */
const TRAIL =
  "[&_ol]:list-[''] [&_ol]:flex-row [&_ol]:flex-wrap [&_ol]:items-center [&_ol]:gap-x-ir-2 [&_ol]:gap-y-ir-1 [&_ol]:ps-0 [&_li]:inline-flex [&_li]:items-center [&_li]:gap-ir-2 [&_li]:text-ir-muted [&_a]:min-h-[2.25rem] [&_a]:rounded-ir-control [&_a]:text-ir-size-small [&_a]:text-ir-muted [&_a]:no-underline [&_a]:ir-motion-colour [&_a:hover]:text-ir-ink [&_a:hover]:underline [&_a[aria-current=page]]:font-medium [&_a[aria-current=page]]:text-ir-ink [&_a[aria-current=page]]:no-underline";

/**
 * `ir-breadcrumb`: the way back up from this page to the front of the site. Text slot: `label` (required). Slot: `items` (its children, `link` blocks).
 *
 * It is a `region` that is a navigation, holding a `list` that is numbered, so the trail is a real `<nav>` with a real `<ol>`.
 * The last link is the page the person is on, and is marked with `aria-current="page"`.
 * Give the links in order, from the front of the site to this page. The label names the navigation, such as "Breadcrumb",
 * because a page with more than one navigation must tell them apart. With no label nothing is drawn.
 */
export class IrBreadcrumb extends IrBlock {
  static readonly observedAttributes = ['label'] as const;

  declare label: string;

  #region: HTMLElement | undefined;
  #list: HTMLElement | undefined;
  #watch: MutationObserver | undefined;

  /** Builds the navigation once, and moves the links the page gave into its list. */
  #build(): HTMLElement {
    const region = document.createElement(blockTag('region'));
    region.setAttribute('kind', 'navigation');
    const list = document.createElement(blockTag('list'));
    list.setAttribute('kind', 'numbered');
    list.classList.add(...TRAIL.split(' '));
    list.append(...this.childNodes);
    region.append(list);
    this.#region = region;
    this.#list = list;
    return region;
  }

  /** Marks the last link as the page being shown. A link draws its own anchor a moment after it arrives, so this waits for it. */
  #markLast(): void {
    const links = [...(this.#list?.querySelectorAll(blockTag('link')) ?? [])];
    links.at(-1)?.querySelector('a')?.setAttribute('aria-current', 'page');
    // Each item but the last ends with a small chevron. It is made once and kept.
    const items = [...(this.#list?.querySelectorAll('li') ?? [])];
    items.forEach((item, index) => {
      const there = item.querySelector(':scope > [data-ir-icon]');
      if (index === items.length - 1) there?.remove();
      else if (there === null) {
        const icon = drawIcon('next');
        icon.classList.add('text-ir-muted');
        item.append(icon);
      }
    });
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
    this.#markLast();
    queueMicrotask(() => this.#markLast());
    if (this.#watch === undefined && typeof MutationObserver === 'function' && this.#list !== undefined) {
      this.#watch = new MutationObserver(() => this.#markLast());
      this.#watch.observe(this.#list, { childList: true, subtree: true });
    }
  }
}

reflect(IrBreadcrumb);
