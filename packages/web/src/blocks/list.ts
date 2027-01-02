import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';

/** `plain` is the old name for `bullets`. It stays until the check refuses old step names (0024). */
const KINDS = ['bullets', 'numbered', 'bare', 'inline', 'plain', 'inline-numbered'] as const;

const LOOKS = ['none', 'trail', 'pages', 'steps'] as const;

const EDGES = ['words', 'icon-only', 'icon-only-narrow'] as const;

const MARKERS = ['disc', 'circle', 'square'] as const;
const MARKER_CLASSES: Readonly<Record<(typeof MARKERS)[number], string>> = { disc: 'ir:list-disc', circle: 'ir:list-[circle]', square: 'ir:list-[square]' };
/** The room for a step's number: the badge's height as it is, or the least size a person presses, or half as much again. */
const MARKER_SIZES = ['small', 'regular', 'large'] as const;
const MARKER_SIZE_CLASSES: Readonly<Record<(typeof MARKER_SIZES)[number], string>> = {
  small: '',
  regular: 'ir:[--ir-marker-size:max(2rem,var(--badge-height))]',
  large: 'ir:[--ir-marker-size:max(2.625rem,var(--badge-height))]',
};
const LABEL_PLACES = ['beside', 'below'] as const;

/** A list drawn as a grid of this many items across, such as a grid of pictures. */
const ACROSS = { '2': 'ir:grid-cols-2', '3': 'ir:grid-cols-3', '4': 'ir:grid-cols-4', '5': 'ir:grid-cols-5', '6': 'ir:grid-cols-6' } as const;

/**
 * An inline list: the items run on in one line that wraps, each item's own blocks kept on one line, with the separator after
 * every item but the last. The separator is drawn by CSS from `--ir-separator`, with empty alternative text, so a screen
 * reader does not say it: the list already says how many items it has. It is in the muted colour, or the step of the brand's tones
 * named by `separatortone` (`--ir-separator-tone`, set by `ir-separatortone-<step>`).
 */
const INLINE =
  'ir:flex-row ir:flex-wrap ir:items-baseline ir:gap-x-ir-2 ir:gap-y-ir-1 ir:[&>*]:list-none! ir:[&>*]:inline-flex! ir:ir-list-inline';

/**
 * The `trail` look (0055): the way back up from a page, as a breadcrumb draws it. The items run on in one line that wraps,
 * with the brand's `next` symbol between two of them, muted, which a screen reader skips. The links are small, muted and
 * plain, darker and underlined when hovered. The page being shown is darker, in the brand's `--trail-current-weight`. The gap round a symbol is `--trail-gap`. Every value is a brand setting.
 */
const TRAIL =
  'ir:flex-row ir:flex-wrap ir:items-center ir:ir-trail ir:gap-y-ir-1 ir:[&>*]:list-none! ir:[&_a]:rounded-ir-control ir:[&_a]:text-ir-size-small ir:[&_a]:no-underline';

/**
 * The `pages` look (0055): links to the pages of a long list, as pagination draws them. One line of ghost links, each at
 * least `--pages-size` square, that wraps when there is no room. The page being shown has an edge, `--pages-current-edge`, a fill, `--pages-current-surface`, and the
 * weight `--pages-current-weight`. The room round them is `--pages-gap`, `--pages-padding-inline` and `--pages-icon-padding`. Every link has a clear edge
 * of the same width, so nothing moves when the page changes. A first link that is not a number is "previous", and gets the
 * brand's `back` symbol before its words; a last one that is not a number is "next", and gets the `next` symbol after them.
 */
/** What a page is turned by, in the pages look: a link to it, or a button where it has no address. */
const PRESSED = 'a, button';
const PAGES = 'ir:flex-row ir:flex-wrap ir:items-center ir:gap-(--pages-gap) ir:ir-pages ir:[&>ir-text_p]:text-ir-size-small ir:[&_:is(a,button)]:text-ir-size-small';

/**
 * The `steps` look (0087): the steps of a task as markers, as a stepper draws them. One line that wraps, with a short line in
 * the brand's line colour between two steps. Each step's button says its number before its words, in a ring the size of a
 * badge. The ring of the current step is filled. A button told it is `done` shows its check in place
 * of its number. The number and the line are drawn by CSS, so nothing is added for a framework to trip on.
 */
const STEPS = 'ir:flex-row ir:flex-wrap ir:items-center ir:gap-ir-2 ir:[&>*]:list-none! ir:ir-steps';

/** A link whose words are a plain number is a page; any other at an end is previous or next. */
const NUMBER = /^\d+$/;

/** What marks a symbol the list draws between two items, so it is never taken for an item. */
const SEPARATOR = 'irSeparator';

/** The links and buttons of the rows take the list's weight. The one being shown keeps its own. */
const ROW_WEIGHT = 'ir:[&_:is(a,button):not([aria-current])]:[font-weight:inherit]';

/**
 * `ir-list`: a list of items: bulleted, numbered, bare or inline. Props: `gap` (a step of the space scale for the room between items, one step by default), `kind`, `size` (a step of the brand's size scale,
 * body when left out), `leading` (a step of the brand's leading scale, or a step per screen; 1.6 when left out), `markertone` (a step of the brand's tones, for the bullet or number; muted when left out), `separatortone` (a step of the brand's tones, for the separator of an inline list, or the words between the steps of a trail) and `look`. `labelledby` (a part that names it, as `@handle.name`). Text slot: `separator`, shown between the items of an inline list or a trail. Slot: `items` (its children).
 * Children: `free`.
 *
 * The block is the list. It carries `role="list"` and gives each block it was given `role="listitem"` where it already stands,
 * so a screen reader says how many items there are, and nothing is moved. A framework that owns the children can add, remove
 * and reorder them. A marker comes from each item showing as a list item. A bare list keeps its role, so it is still a list.
 * An inline list puts its items in one line and its separator between them, never after the last; the check refuses a
 * separator on a list that is not inline (IR136).
 *
 * With the `steps` look the items are the steps of a task, each a button; a button that is done says so itself (0087).
 * `markersize` is how large the number's ring is, `labelplace` below puts the words under it, and `fullwidth` lets the lines
 * between the steps take the room. `marker` is the kind of bullet; `start` and `reversed` are for a numbered list (0208).
 *
 * `look` gives a look to what is placed in it, from a closed list (0055). With `trail` the list is a trail of links: in one
 * line, with the brand's `next` symbol after every item but the last. The symbols are the list's own, marked
 * `data-ir-separator` and hidden from a screen reader, and are put right again whenever the page adds, removes or moves an item.
 */
export class IrList extends IrBlock {
  static readonly observedAttributes = ['kind', 'size', 'separatortone', 'separator', 'look', 'edges', 'tracking', 'tap', 'labelledby', 'gap', 'leading', 'markertone', 'controlsize', 'itempadding', 'marker', 'start', 'reversed', 'markersize', 'labelplace', 'fullwidth', 'equal', 'columns', 'chosentone', 'thickness', 'overflow', 'round', 'pageframe', 'stepmarker', 'weight'] as const;

  declare kind: string;
  declare size: string;
  declare separator: string;
  declare separatortone: string;
  declare look: string;
  declare edges: string;
  declare tap: string;
  declare gap: string;
  declare labelledby: string;
  declare leading: string;
  declare markertone: string;
  declare columns: string;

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

  /**
   * With the trail look, one mark after every item but the last, and none without it: the brand's `next` symbol, or the words
   * of `separator` when the use gives them. Only a missing or misplaced one is changed.
   */
  #separate(): void {
    const items = this.#items();
    const words = this.getAttribute('separator') ?? '';
    const wanted = this.choice('look', LOOKS, 'none') === 'trail' ? items.slice(0, -1) : [];
    const kept = [...this.children].filter(child => child instanceof HTMLElement && child.dataset[SEPARATOR] !== undefined);
    const right = kept.length === wanted.length && wanted.every((item, index) => item.nextElementSibling === kept[index]) && kept.every(mark => (mark as HTMLElement).dataset[SEPARATOR] === words);
    if (right) return;
    for (const old of kept) old.remove();
    for (const item of wanted) {
      let mark: HTMLElement;
      if (words === '') mark = drawIcon('next');
      else {
        mark = document.createElement('span');
        mark.setAttribute('aria-hidden', 'true');
        mark.textContent = words;
      }
      // Words between two steps take the tone the use names, as an inline list's separator does. A symbol stays muted.
      mark.classList.add(words === '' ? 'ir:text-ir-muted' : 'ir:ir-between');
      if (words === '') mark.classList.add('ir:size-(--trail-mark-size)!');
      mark.dataset[SEPARATOR] = words;
      item.after(mark);
    }
  }

  /**
   * With the pages look, the brand's `back` symbol before the words of a first link that is not a number, and `next` after a
   * last one. A link draws its words again when they change, which takes its symbol away, so this runs again whenever anything
   * inside the list changes, and only adds or takes away a symbol that is missing or out of place.
   */
  #chevrons(): void {
    const pages = this.choice('look', LOOKS, 'none') === 'pages';
    const anchors = this.#items().map(item => item.querySelector<HTMLElement>(PRESSED));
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

  /**
   * With the pages look and `edges: icon-only`, the words of previous and next are kept for a screen reader and left out of
   * the picture, so a link shows its symbol alone; with `icon-only-narrow` they are left out only below the small screen size. Anything else leaves its words as they were.
   */
  #hideWords(): void {
    const edges = this.choice('look', LOOKS, 'none') === 'pages' ? this.choice('edges', EDGES, 'words') : 'words';
    const only = edges !== 'words';
    for (const item of this.#items()) {
      const anchor = item.querySelector<HTMLElement>(PRESSED);
      const icon = anchor?.querySelector<HTMLElement>(':scope > [data-ir-chevron]');
      if (anchor === null || anchor === undefined) continue;
      const wrapped = anchor.querySelector<HTMLElement>(':scope > [data-ir-words]');
      if (only && icon !== null && icon !== undefined) {
        if (wrapped !== null) continue;
        const words = [...anchor.childNodes].filter(node => node !== icon);
        if (words.length === 0) continue;
        const span = document.createElement('span');
        span.dataset.irWords = '';
        span.className = edges === 'icon-only' ? 'ir:sr-only' : 'ir:max-sm:sr-only';
        words[0]?.before(span);
        span.append(...words);
      } else if (wrapped !== null) {
        wrapped.replaceWith(...wrapped.childNodes);
      }
    }
  }

  /**
   * With `start` or `reversed`, the numbers begin at that number or count down to 1, by the browser's own list counter.
   * A reversed list with no `start` begins at the number of its items.
   */
  #count(): void {
    const numbered = this.getAttribute('kind')?.endsWith('numbered') === true;
    const reversed = numbered && this.flag('reversed');
    const given = Number(this.getAttribute('start') ?? '');
    const start = numbered && this.hasAttribute('start') && Number.isInteger(given) ? given : undefined;
    const items = this.#items();
    this.style.setProperty('counter-reset', reversed ? `list-item ${(start ?? items.length) + 1}` : start === undefined ? '' : `list-item ${start - 1}`);
    for (const item of items) item.style.setProperty('counter-increment', reversed ? 'list-item -1' : '');
  }

  #keep(): void {
    if (this.hasAttribute('start') || this.hasAttribute('reversed') || this.style.getPropertyValue('counter-reset') !== '') this.#count();
    this.#mirror();
    this.#separate();
    this.#chevrons();
    this.#hideWords();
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
    this.#inside = new MutationObserver(() => {
        this.#chevrons();
      this.#hideWords();
    });
    this.#inside.observe(this, { childList: true, subtree: true });
  }

  /** The steps look with its settings: how large the number's ring is, where the words sit, and whether the lines fill the width. */
  #steps(): string {
    const size = MARKER_SIZE_CLASSES[this.choice('markersize', MARKER_SIZES, 'small')];
    const below = this.choice('labelplace', LABEL_PLACES, 'beside') === 'below' ? 'ir:ir-steps-below' : '';
    // One line that scrolls, when asked. The room round it keeps the focus ring of a step from being cut off.
    const line = this.getAttribute('overflow') === 'scroll' ? 'ir:flex-nowrap! ir:overflow-x-auto ir:p-ir-1 ir:*:shrink-0' : '';
    const dot = this.getAttribute('stepmarker') === 'dot' ? 'ir:ir-steps-dot' : '';
    return `${STEPS} ${dot} ${size} ${below} ${line} ${this.flag('fullwidth') ? 'ir:ir-steps-full' : ''} ${this.space(['chosentone', 'thickness'])}`;
  }

  protected override update(): void {
    const look = this.choice('look', LOOKS, 'none');
    const trail = look === 'trail';
    const pages = look === 'pages';
    const kind = this.choice('kind', KINDS, 'bullets');
    const numbered = kind === 'numbered';
    const marker = this.space(['markertone']);
    const marks = look === 'steps' ? `${this.#steps()}${this.flag('equal') ? ' ir:ir-steps-equal' : ''}` : trail ? (this.scaleStep('size', '') === '' ? TRAIL : TRAIL.replace('ir:[&_a]:text-ir-size-small', 'ir:[&_a]:text-[length:inherit]')) : pages ? (this.scaleStep('size', '') === '' ? PAGES : PAGES.replaceAll('text-ir-size-small', 'text-[length:inherit]')) : kind === 'inline' ? INLINE : kind === 'inline-numbered' ? 'ir:flex-row ir:flex-wrap ir:gap-x-ir-6 ir:ps-ir-5 ir:marker:text-ir-muted ir:[&>*]:list-item! ir:list-decimal' : kind === 'bare' ? 'ir:flex-col ir:[&>*]:list-none!' : `ir:flex-col ir:ps-ir-5 ${marker === '' ? 'ir:marker:text-ir-muted' : `ir:marker:text-[color:var(--ir-marker-tone)] ${marker}`} ir:[&>*]:list-item! ${numbered ? 'ir:list-decimal' : MARKER_CLASSES[this.choice('marker', MARKERS, 'disc')]}`;
    const size = this.scaleStep('size', '');
    const room = this.hasAttribute('gap') ? this.looks(['gap']) : 'ir:gap-ir-1';
    // An inline list keeps its own room between its items. A gap the use names takes its place, 0 too.
    const inlined = kind === 'inline' && look === 'none' && this.hasAttribute('gap') ? this.looks(['gap']) : '';
    const leading = this.space(['leading']);
    const separatorTone = (kind === 'inline' && look === 'none') || (trail && this.hasAttribute('separator')) ? this.space(['separatortone']) : '';
    const across = kind === 'bare' && look === 'none' ? this.choice('columns', ['2', '3', '4', '5', '6', ''] as const, '') : '';
    // The corner of one use rounds each page link, not the list (0260).
    const round = this.scaleStep('round', '') === '' ? '' : `ir-corner-${this.scaleStep('round', '')}`;
    this.paint(`${across === '' ? 'ir:flex' : `ir:grid ${ACROSS[across]}`} ir:min-w-0 ${kind === 'inline' || trail || pages || look === 'steps' ? inlined : room} ir:font-ir-body ${size === '' ? 'ir:text-ir-size-body' : `ir-size-${size}`} ${leading === '' ? 'ir:leading-[1.6]' : leading} ir:text-ir-ink ${inlined === '' ? marks : marks.replace('ir:gap-x-ir-2 ir:gap-y-ir-1 ', '')} ${separatorTone} ${this.looks(['tracking', 'controlsize'])} ${this.scaleStep('weight', '') === '' ? '' : `${this.looks(['weight'])} ${ROW_WEIGHT}`} ${pages ? `${this.space(['chosentone', 'itempadding'])} ${round}` : trail ? this.space(['itempadding']) : ''} ${pages && this.flag('pageframe') ? 'ir-pageframe' : ''}`.trim());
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
