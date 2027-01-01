import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';

const RANKS = ['1', '2', '3', '4', '5', '6'] as const;

const RANK_TAGS = { '1': 'h1', '2': 'h2', '3': 'h3', '4': 'h4', '5': 'h5', '6': 'h6' } as const;

/** Every rank is a share of the brand's one heading size, so the size itself is still a setting. */
const RANK_CLASSES: Readonly<Record<(typeof RANKS)[number], string>> = {
  '1': 'ir:ir-title-fill ir:text-[length:calc(var(--heading-size)*1.2)]',
  '2': 'ir:text-ir-size-heading',
  '3': 'ir:text-[length:calc(var(--heading-size)*0.85)]',
  '4': 'ir:text-[length:calc(var(--heading-size)*0.7)]',
  // Ranks 5 and 6 are never drawn under the brand's small words.
  '5': 'ir:text-[length:max(var(--heading-size)*0.6,var(--text-small))]',
  '6': 'ir:text-[length:max(var(--heading-size)*0.5,var(--text-small))]',
};

/**
 * At display size every rank draws at the brand's one display size, as every other step of `size` sets the size outright
 * whatever the rank (issue 135). Rank 1, the page's own title, also takes the brand's title fill.
 */
const DISPLAY_CLASSES: Readonly<Record<(typeof RANKS)[number], string>> = {
  '1': 'ir:ir-title-fill ir:text-[length:var(--display-size)]',
  '2': 'ir:text-[length:var(--display-size)]',
  '3': 'ir:text-[length:var(--display-size)]',
  '4': 'ir:text-[length:var(--display-size)]',
  '5': 'ir:text-[length:var(--display-size)]',
  '6': 'ir:text-[length:var(--display-size)]',
};

/** The brand's look for each rank: its face and weight, and its own case and letter spacing. Written out whole, so Tailwind's scan finds them. */
const RANK_TYPES: Readonly<Record<(typeof RANKS)[number], string>> = {
  '1': 'ir:ir-type-heading-1',
  '2': 'ir:ir-type-heading-2',
  '3': 'ir:ir-type-heading-3',
  '4': 'ir:ir-type-heading-4',
  // Ranks 5 and 6 take the brand's look for rank 4: a level in the outline, not a look of their own.
  '5': 'ir:ir-type-heading-4',
  '6': 'ir:ir-type-heading-4',
};

/** Written out whole, so the stylesheet's build finds each. */
const WRAPS = { wrap: 'ir:text-wrap', balance: 'ir:text-balance', pretty: 'ir:text-pretty' } as const;

/**
 * `ir-heading`: a heading. With a link in its `link` slot and no `text`, its words are that link, in the heading's type.
 * Props: `rank` (1 to 6), `size`, `weight`, `face`, `tone`, `leading`, `tracking`, `case`, `align`, `icon`, `unseen`, `wrap`, `gradient`, `pressable` and `cover`. Event: `press`, when pressable. Text slot: `text`. Slot: `link`.
 * With `icon`, a symbol from the brand's set stands before the words, in the heading's tone, so the two read as one, as a drawer's
 * title does. It is decoration: a screen reader says the words alone.
 * `size` and `leading` take a step, or a step per screen such as `"title lg:heading"`.
 *
 * Rank 1 is the page's own title. A page has exactly one. With no rank it is a rank 2 heading, for a section.
 * The rank is structure only: a step of `size` or `leading` sets the look, so a rank 1 heading may be drawn at body size and still be the real `h1`.
 */
export class IrHeading extends IrBlock {
  static readonly observedAttributes = ['text', 'rank', 'size', 'weight', 'face', 'tone', 'leading', 'tracking', 'case', 'align', 'icon', 'unseen', 'wrap', 'gradient', 'pressable', 'cover'] as const;

  declare text: string;
  declare rank: string;
  declare size: string;
  declare weight: string;
  declare face: string;
  declare tone: string;
  declare leading: string;
  declare tracking: string;
  declare case: string;
  declare align: string;
  declare icon: string;
  declare unseen: string;

  protected override update(): void {
    this.paint(this.flag('unseen') ? 'ir:sr-only' : 'ir:block');
    const rank = this.choice('rank', RANKS, '2');
    // Read before the heading element is made, which leaves the block holding that element alone.
    const placed = this.#link();
    const heading = this.inner(RANK_TAGS[rank]);
    // At display size the rank still says where the heading sits in the outline. Only its size changes, to the brand's
    // display size, at every rank.
    // `display` was a setting of its own until the check refuses it (0024). It reads as the display step of the size scale.
    const named = this.scaleStep('size', this.flag('display') ? 'display' : '');
    const display = named === 'display';
    // A step per screen, such as "title lg:heading" (0040, issue 145): a class for each part, each reading the step's brand setting.
    const perScreen = named === '' ? this.perScreen('size') : '';
    // A step sets the size outright. Without one, the rank sets it.
    const size = display ? DISPLAY_CLASSES[rank] : named !== '' ? `ir-size-${named}` : perScreen !== '' ? perScreen : RANK_CLASSES[rank];
    const tone = this.scaleStep('tone', '');
    // A leading step, or a step per screen, takes the place of the heading's own line height.
    const leading = this.space(['leading']) === '' ? (display ? 'ir:leading-[0.95]' : 'ir:leading-tight') : '';
    // A word at display size may be wider than a narrow screen. It breaks, so the page never scrolls sideways (WCAG 1.4.10).
    // That holds at any screen size where a step per screen reaches display too.
    const wide = display || /(^|:)ir-size-display(\s|$)/.test(perScreen);
    const icon = this.getAttribute('icon') ?? '';
    const wrap = this.choice('wrap', ['wrap', 'balance', 'pretty', ''] as const, '');
    const pressable = this.flag('pressable');
    const wrapping = wrap !== '' ? WRAPS[wrap] : wide ? 'ir:[text-wrap:var(--display-wrap)]' : '';
    heading.className = `${RANK_TYPES[rank]} ${tone === '' ? 'ir:text-ir-ink' : `ir-tone-${tone}`} ${leading} ${wrapping} ${wide ? 'ir:wrap-anywhere' : ''} ${size} ${this.looks(['weight', 'face', 'leading', 'tracking'])} ${this.letterCase()} ${this.flag('gradient') ? 'ir:ir-words-fill' : ''} ${this.behave()} ${icon === '' || pressable ? '' : 'ir:flex ir:items-center ir:gap-ir-2'}`;
    const words = this.getAttribute('text') ?? '';
    // A link placed in the link slot is the heading's words, so the heading holds that one element and nothing else (0273).
    if (placed !== undefined) {
      if (heading.childNodes.length !== 1 || heading.firstChild !== placed) heading.replaceChildren(placed);
      return;
    }
    // The symbol takes the colour of the words, so it is in the heading's tone, and is hidden from a screen reader (0020).
    if (!pressable) {
      if (icon === '') this.setText(heading, words);
      // Kept as it is when it already holds just these, so a page the server drew is adopted, not drawn again.
      else this.fillWith(heading, [drawIcon(icon), document.createTextNode(words)]);
      return;
    }
    const line = document.createElement('span');
    line.textContent = words;
    const held: Node[] = icon === '' ? [line] : [drawIcon(icon), line];
    let button = heading.firstElementChild as HTMLButtonElement | null;
    if (button === null || button.localName !== 'button' || heading.childNodes.length !== 1) {
      button = document.createElement('button');
      heading.replaceChildren(button);
    }
    button.type = 'button';
    button.className = `ir:ir-focus ir:flex ir:min-h-ir-tap ir:cursor-pointer ir:items-center ir:gap-ir-2 ir:border-0 ir:bg-transparent ir:p-0 ir:text-start ir:[font:inherit] ir:[color:inherit] ir:[letter-spacing:inherit] ir:[text-transform:inherit] ${this.flag('cover') ? 'ir:ir-cover' : ''}`;
    // The same listener given twice is one, so a button a server drew gets it and no button gets two.
    button.addEventListener('click', this.#press);
    this.fillWith(button, held);
  }

  /** What the page put in the link slot, kept once seen. A heading a server drew already holds it inside its element. */
  #placed: Element | undefined;

  #link(): Element | undefined {
    this.#placed ??= this.querySelector(':scope > :is(h1, h2, h3, h4, h5, h6) > :is(ir-link, ir-outside-link), :scope > :is(ir-link, ir-outside-link)') ?? undefined;
    return this.#placed;
  }

  readonly #press = (): void => {
    this.raiseAndWait('press', {});
  };
}

reflect(IrHeading);
