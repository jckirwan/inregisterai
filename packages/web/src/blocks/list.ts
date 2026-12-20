import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';

/** `plain` is the old name for `bullets`. It stays until the check refuses old step names (0024). */
const KINDS = ['bullets', 'numbered', 'bare', 'inline', 'plain'] as const;

const LOOKS = ['none', 'trail', 'pages'] as const;

/**
 * An inline list: the items run on in one line that wraps, each item's own blocks kept on one line, with the separator after
 * every item but the last. The separator is drawn by CSS from `--ir-separator`, with empty alternative text, so a screen
 * reader does not say it: the list already says how many items it has. It is in the muted colour, or the step of the brand's tones
 * named by `separatortone` (`--ir-separator-tone`, set by `ir-separatortone-<step>`).
 */
const INLINE =
  'ir:flex-row ir:flex-wrap ir:items-baseline ir:gap-x-ir-2 ir:gap-y-ir-1 ir:[&>*]:list-none! ir:[&>*]:inline-flex! ir:[&>*]:items-baseline ir:[&>*]:gap-x-ir-2 ir:[&>*:not(:last-child)]:after:text-[color:var(--ir-separator-tone,var(--color-muted))] ir:[&>*:not(:last-child)]:after:content-(--ir-separator)';

/**
 * The `trail` look (0055): the way back up from a page, as a breadcrumb draws it. The items run on in one line that wraps,
 * with the brand's `next` symbol between two of them, muted, which a screen reader skips. The links are small, muted and
 * plain, darker and underlined when hovered. The page being shown is darker and medium weight. Every value is a brand setting.
 */
const TRAIL =
  'ir:flex-row ir:flex-wrap ir:items-center ir:gap-x-ir-2 ir:gap-y-ir-1 ir:[&>*]:list-none! ir:[&_a]:min-h-(--row-height) ir:[&_a]:rounded-ir-control ir:[&_a]:text-ir-size-small ir:[&_a]:text-ir-muted ir:[&_a]:no-underline ir:[&_a]:ir-motion-colour ir:[&_a:hover]:text-ir-ink ir:[&_a:hover]:underline ir:[&_a[aria-current=page]]:font-medium ir:[&_a[aria-current=page]]:text-ir-ink ir:[&_a[aria-current=page]]:no-underline';

/**
 * The `pages` look (0055): links to the pages of a long list, as pagination draws them. One line of square ghost links that
 * wraps when there is no room. The page being shown has an edge in the text colour and is semibold. Every link has a clear edge
 * of the same width, so nothing moves when the page changes. A first link that is not a number is "previous", and gets the
 * brand's `back` symbol before its words; a last one that is not a number is "next", and gets the `next` symbol after them.
 */
const PAGES =
  "ir:flex-row ir:flex-wrap ir:items-center ir:gap-ir-1 ir:[&>*]:list-none! ir:[&_a]:inline-flex ir:[&_a]:min-h-(--row-height) ir:[&_a]:min-w-(--row-height) ir:[&_a]:items-center ir:[&_a]:justify-center ir:[&_a]:gap-ir-1 ir:[&_a]:rounded-ir-control ir:[&_a]:border-(length:--rule-width) ir:[&_a]:border-solid ir:[&_a]:border-transparent ir:[&_a]:px-ir-2 ir:[&_a]:text-ir-size-small ir:[&_a]:font-medium ir:[&_a]:text-ir-ink ir:[&_a]:no-underline ir:[&_a]:ir-motion-colour ir:[&_a:hover]:bg-ir-highlight ir:[&_a:focus-visible]:bg-ir-highlight ir:[&_a[aria-current=page]]:border-ir-ink ir:[&_a[aria-current=page]]:font-semibold ir:[&_a[aria-current=page]]:text-ir-ink";

/** A link whose words are a plain number is a page; any other at an end is previous or next. */
const NUMBER = /^\d+$/;

/** What marks a symbol the list draws between two items, so it is never taken for an item. */
const SEPARATOR = 'irSeparator';

/**
 * `ir-list`: a list of items: bulleted, numbered, bare or inline. Props: `gap` (a step of the space scale for the room between items, one step by default), `kind`, `size` (a step of the brand's size scale,
 * body when left out), `separatortone` (a step of the brand's tones, for the separator of an inline list) and `look`. `labelledby` (a part that names it, as `@handle.name`). Text slot: `separator`, shown between the items of an inline list. Slot: `items` (its children).
 * Children: `free`.
 *
 * The block is the list. It carries `role="list"` and gives each block it was given `role="listitem"` where it already stands,
 * so a screen reader says how many items there are, and nothing is moved. A framework that owns the children can add, remove
 * and reorder them. A marker comes from each item showing as a list item. A bare list keeps its role, so it is still a list.
 * An inline list puts its items in one line and its separator between them, never after the last; the check refuses a
 * separator on a list that is not inline (IR136).
 *
 * `look` gives a look to what is placed in it, from a closed list (0055). With `trail` the list is a trail of links: in one
 * line, with the brand's `next` symbol after every item but the last. The symbols are the list's own, marked
 * `data-ir-separator` and hidden from a screen reader, and are put right again whenever the page adds, removes or moves an item.
 */
export class IrList extends IrBlock {
  static readonly observedAttributes = ['kind', 'size', 'separatortone', 'separator', 'look', 'tap', 'labelledby', 'gap'] as const;

  declare kind: string;
  declare size: string;
  declare separator: string;
  declare separatortone: string;
  declare look: string;
  declare tap: string;
  declare gap: string;
  declare labelledby: string;

  /** The items the page gave, in order: every child but the list's own symbols. */
  #items(): HTMLElement[] {
    return [...this.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.dataset[SEPARATOR] === undefined);
  }

  /** Gives every item its role. */
  #mirror(): void {
    for (const child of this.#items()) {
      if (child.getAttribute('role') !== 'listitem') child.setAttribute('role', 'listitem');
    }
  }

  /** With the trail look, one symbol after every item but the last, and none without it. Only a missing or misplaced one is changed. */
  #separate(): void {
    const items = this.#items();
    const wanted = this.choice('look', LOOKS, 'none') === 'trail' ? items.slice(0, -1) : [];
    const kept = [...this.children].filter(child => child instanceof HTMLElement && child.dataset[SEPARATOR] !== undefined);
    const right = kept.length === wanted.length && wanted.every((item, index) => item.nextElementSibling === kept[index]);
    if (right) return;
    for (const old of kept) old.remove();
    for (const item of wanted) {
      const icon = drawIcon('next');
      icon.classList.add('ir:text-ir-muted');
      icon.dataset[SEPARATOR] = '';
      item.after(icon);
    }
  }

  /**
   * With the pages look, the brand's `back` symbol before the words of a first link that is not a number, and `next` after a
   * last one. A link draws its words again when they change, which takes its symbol away, so this runs again whenever anything
   * inside the list changes, and only adds or takes away a symbol that is missing or out of place.
   */
  #chevrons(): void {
    const pages = this.choice('look', LOOKS, 'none') === 'pages';
    const anchors = this.#items().map(item => item.querySelector('a'));
    anchors.forEach((anchor, index) => {
      if (anchor === null) return;
      const edge = !pages ? undefined : index === 0 ? 'back' : index === anchors.length - 1 ? 'next' : undefined;
      const there = anchor.querySelector<HTMLElement>(':scope > [data-ir-chevron]');
      const words = [...anchor.childNodes].filter(node => node !== there).map(node => node.textContent ?? '').join('').trim();
      const wanted = edge !== undefined && !NUMBER.test(words) ? edge : undefined;
      if (there !== null && there.dataset.irChevron === wanted) return;
      there?.remove();
      if (wanted === undefined) return;
      const icon = drawIcon(wanted);
      icon.dataset.irChevron = wanted;
      if (wanted === 'back') anchor.prepend(icon);
      else anchor.append(icon);
    });
  }

  #keep(): void {
    this.#mirror();
    this.#separate();
    this.#chevrons();
  }

  #inside: MutationObserver | undefined;

  /** A link draws its words again without the list being told, so the pages look watches what is inside its items. */
  #watchInside(): void {
    const pages = this.choice('look', LOOKS, 'none') === 'pages';
    if (!pages) {
      this.#inside?.disconnect();
      this.#inside = undefined;
      return;
    }
    if (this.#inside !== undefined || typeof MutationObserver !== 'function') return;
    this.#inside = new MutationObserver(() => this.#chevrons());
    this.#inside.observe(this, { childList: true, subtree: true });
  }

  protected override update(): void {
    const look = this.choice('look', LOOKS, 'none');
    const trail = look === 'trail';
    const pages = look === 'pages';
    const kind = this.choice('kind', KINDS, 'bullets');
    const numbered = kind === 'numbered';
    const marks = trail ? (this.scaleStep('size', '') === '' ? TRAIL : TRAIL.replace('ir:[&_a]:text-ir-size-small', 'ir:[&_a]:text-[length:inherit]')) : pages ? (this.scaleStep('size', '') === '' ? PAGES : PAGES.replace('ir:[&_a]:text-ir-size-small', 'ir:[&_a]:text-[length:inherit]')) : kind === 'inline' ? INLINE : kind === 'bare' ? 'ir:flex-col ir:[&>*]:list-none!' : `ir:flex-col ir:ps-ir-5 ir:marker:text-ir-muted ir:[&>*]:list-item! ${numbered ? 'ir:list-decimal' : 'ir:list-disc'}`;
    const size = this.scaleStep('size', '');
    const separatorTone = kind === 'inline' && look === 'none' ? this.space(['separatortone']) : '';
    this.paint(`ir:flex ir:min-w-0 ${kind === 'inline' || trail || pages ? '' : this.hasAttribute('gap') ? this.looks(['gap']) : 'ir:gap-ir-1'} ir:font-ir-body ${size === '' ? 'ir:text-ir-size-body' : `ir-size-${size}`} ir:leading-[1.6] ir:text-ir-ink ${marks} ${separatorTone}`.trim());
    // The words go into a CSS string, so a quote or a backslash in them is escaped and cannot end it.
    const separator = kind === 'inline' && look === 'none' ? (this.getAttribute('separator') ?? '') : '';
    if (separator === '') this.style.removeProperty('--ir-separator');
    else this.style.setProperty('--ir-separator', `"${separator.replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\A ')}" / ""`);
    this.setAttribute('role', 'list');
    // Named by a part, such as the heading over a group of links, as @handle.name gives it.
    this.pass(this, 'aria-labelledby', this.getAttribute('labelledby'));
    this.#keep();
    // A link draws itself a moment after it arrives, so the symbols are put right again then.
    queueMicrotask(() => this.#keep());
    this.watchChildren(() => this.#keep());
    this.#watchInside();
  }
}

reflect(IrList);
