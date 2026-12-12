import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { blockTag } from './register.ts';

/**
 * The trail is one line of links. The ancestors are muted and plain, and darker when hovered. The page being shown
 * is darker and medium weight, and is not drawn as a link. A chevron between them is drawn by the block and a screen reader skips it.
 */
const TRAIL =
  'flex flex-row flex-wrap items-center gap-x-ir-2 gap-y-ir-1 [&_a]:min-h-(--row-height) [&_a]:rounded-ir-control [&_a]:text-ir-size-small [&_a]:text-ir-muted [&_a]:no-underline [&_a]:ir-motion-colour [&_a:hover]:text-ir-ink [&_a:hover]:underline [&_a[aria-current=page]]:font-medium [&_a[aria-current=page]]:text-ir-ink [&_a[aria-current=page]]:no-underline';

/**
 * `ir-breadcrumb`: the way back up from this page to the front of the site. Text slot: `label` (required). Slot: `items` (its children, `link` blocks). Children: `free`.
 *
 * The block is the navigation: it carries `role="navigation"` and the label, and the links stay where the page put them, so a
 * framework that owns them can add, remove and reorder them. The block marks the last link as the page the person is on, with
 * `aria-current="page"`, and keeps a chevron between each pair of links. Give the links in order, from the front of the site to this
 * page. The label names the navigation, such as "Breadcrumb", because a page with more than one navigation must tell them
 * apart. With no label nothing is drawn.
 */
export class IrBreadcrumb extends IrBlock {
  static readonly observedAttributes = ['label'] as const;

  declare label: string;

  /** The links the page gave, in order. Anything else among them is not a link and is left alone. */
  #links(): HTMLElement[] {
    return [...this.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.localName === blockTag('link'));
  }

  /** Marks the last link as the page being shown, and keeps one chevron after every other link. A link draws its anchor a moment after it arrives, so this runs again then. */
  #mark(): void {
    const links = this.#links();
    for (const link of links) link.querySelector('a')?.removeAttribute('aria-current');
    links.at(-1)?.querySelector('a')?.setAttribute('aria-current', 'page');
    // The chevrons are the block's own and are told apart from the links by `data-ir-separator`. Only a missing or misplaced one is changed.
    const wanted = links.slice(0, -1);
    const kept = [...this.children].filter(child => child instanceof HTMLElement && child.dataset.irSeparator !== undefined);
    const right = kept.length === wanted.length && wanted.every((link, index) => link.nextElementSibling === kept[index]);
    if (right) return;
    for (const old of kept) old.remove();
    for (const link of wanted) {
      const icon = drawIcon('next');
      icon.classList.add('text-ir-muted');
      icon.dataset.irSeparator = '';
      link.after(icon);
    }
  }

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.paint('hidden');
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    this.paint(`min-w-0 ${TRAIL}`);
    this.setAttribute('role', 'navigation');
    this.setAttribute('aria-label', label);
    this.#mark();
    queueMicrotask(() => this.#mark());
    this.watchChildren(() => this.#mark());
  }
}

reflect(IrBreadcrumb);
