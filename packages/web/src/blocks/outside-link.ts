import { waitingLink } from './waiting-link.ts';
import { IrBlock, reflect } from './base.ts';
import { BARE_SYMBOL, BUTTON_FRAME, BUTTON_LOOK, ICON_FRAMES } from './button.ts';
import { CARD_HOVERS, CARD_HOVER_CLASSES } from './card-hover.ts';
import { stepIcon, withIcon } from './icons.ts';
import { isSafeAddress } from '../address.ts';
import { disabledLink } from './disabled-link.ts';
import { spokenName } from './described.ts';
import { markOpens, newWindowIcon, newWindowWords, opensNew } from './opens.ts';

const LOOKS = ['link', 'button'] as const;

const LOOK_CLASSES: Readonly<Record<(typeof LOOKS)[number], string>> = {
  link: 'ir:ir-focus ir:inline-flex ir:min-h-ir-tap ir:items-center ir:gap-ir-2 ir:text-ir-ink',
  button: `${BUTTON_LOOK} ir:no-underline`,
};

const REACHES = ['tap', 'words'] as const;

/** The button look with a size of words of its own, so the brand's button size does not fight it. */
const SIZED_BUTTON = `${BUTTON_FRAME} ir:no-underline`;

/** The brand's button padding for an emphasis: at the sides, and above and below. */
function padding(emphasis: string): { readonly across: string; readonly down: string } {
  return {
    across: emphasis === 'quiet' ? 'ir:px-ir-button-x-quiet' : emphasis === 'secondary' ? 'ir:px-ir-button-x-secondary' : 'ir:px-ir-button-x',
    down: emphasis === 'secondary' ? 'ir:py-ir-button-y-secondary' : 'ir:py-ir-button-y',
  };
}

/** The line under a link's words: the brand's rule width and line colour, set below the words by a step of space. */
const UNDERLINE = 'ir:underline ir:decoration-(length:--link-line-width) ir:decoration-(color:--link-line-colour) ir:underline-offset-(--link-underline-offset)';

/**
 * With `align: start` the link is a grid of one row, so words that wrap start at the start and a symbol can sit beside the first
 * of their lines, while a single line still stands in the middle of the link's height.
 */
function startAligned(classes: string): string {
  return `${classes.replace('ir:inline-flex ', 'ir:inline-grid ir:grid-flow-col ir:content-center ').replace('ir:items-center', 'ir:items-start').replace('ir:justify-center', 'ir:justify-start').replace('ir:text-center', '')} ir:justify-start ir:text-start`;
}

/** The margin that stands a symbol in the middle of the first line of words. */
const FIRST_LINE = 'ir:mt-[max(0px,calc((1lh-var(--icon-size))/2))]';

/**
 * The button look at a density step, with the room `button` takes at that step: the step's own height, the brand's button
 * padding for the emphasis, and the compact button's size of words. So the two stand the same height side by side.
 */
function stepped(step: string, emphasis: string, sized: boolean): string {
  const compact = step === 'compact';
  const { across, down } = padding(emphasis);
  const room = emphasis === 'text' ? (compact ? '' : 'ir:min-h-ir-tap ir:py-ir-2') : `${compact ? 'ir:px-ir-button-x-compact' : across} ${down}`;
  const words = sized ? '' : compact ? 'ir:text-(length:--button-size-compact)' : 'ir:text-ir-size-button';
  return `${BUTTON_FRAME} ${words} ${room} ir:no-underline ir-density-${step}`;
}

/**
 * `ir-outside-link`: goes to an address on another site, or gets a file. Props: `href`, `look`, `emphasis`, `download`,
 * `density`, `gap`, `align`, `tone`,
 * `opens`, `size`, `weight`, `tracking`, `face`, `case`, `underline`, `icon`, `iconplace`, `iconsize`, `icontone`, `show`, `cover` and
 * `cardhover`. Text slots: `label`, `newwindowlabel`. Slot: `picture`, one `image`.
 *
 * It draws a real `<a href>`. Unlike `link`, the address is not a page of this site, so the check cannot know it exists.
 * Only an address that starts with `https:`, `http:`, `mailto:`, `tel:`, `/` or `#` is used. Any other address leaves
 * the link with no `href`, with a warning on the console. With `look` set to `button` it is drawn like a button, at the
 * step of `emphasis` it is given, and it still goes somewhere: it is a link, not a button. Emphasis is drawn only on the
 * button look; the check refuses it on the link look (IR136).
 *
 * With `density` the button look is as tall as a `button` at that step. `gap` is the room between the words and the symbol
 * beside them, `align: start` sets wrapped words at the start with the symbol beside their first line, and `tone` colours the
 * link look's words as it does on `link`. `reach: words` draws the link look only as tall as its words, whose line is `leading`.
 *
 * With `show` set to `icon-only` the words are hidden from the eye and stay for a screen reader, so the link is still named
 * by them, and it is at least the brand's tap size each way. With no icon the words are shown, so the link is never empty.
 * `cover` and `cardhover` work as they do on `link`. With `iconframe` the button look shows the icon alone in the frame `button`
 * draws for one, and `round` is a step of the round scale for that frame.
 *
 * `disabled` and `reason`, `underline: hover` and `spokenlabel` work as on `link`.
 *
 * With `opens: new` the address opens in a new window, as on `link` (see `opens.ts`): `rel="noopener noreferrer"`, the words
 * of `newwindowlabel` after the label for a screen reader, and the brand's new window symbol after the words when the use
 * names no icon of its own and does not say `newwindowmark: none` (0112). With no `newwindowlabel` the link opens here (IR136).
 *
 * With an `image` in its `picture` slot the picture is the link (issue 268). The anchor holds the picture, so the link is named by
 * the picture's alt text, and `label`, if given, after it. It takes no look of words: no line, no colour of its own, only the
 * brand's focus ring round the picture. The check refuses a link with no label and no picture with alt text (IR218). The image
 * draws only the picture: where the link goes is the page's, such as a registered picture's own file from `picture-file`.
 *
 * `size`, `weight`, `tracking` and `face` are steps of the brand's scales, and `case` a fixed list. With `underline: none` the link
 * look drops its line, which the check allows only with a bold or heavy weight, so the link is still marked by something
 * other than colour (WCAG 1.4.1). Without that weight the line stays. `iconsize` and `icontone` are steps of the icon and
 * tone scales for the icon alone.
 */
export class IrOutsideLink extends IrBlock {
  static readonly observedAttributes = ['waiting', 'label', 'href', 'look', 'emphasis', 'density', 'gap', 'align', 'tone', 'download', 'opens', 'newwindowlabel', 'size', 'weight', 'tracking', 'face', 'case', 'underline', 'icon', 'iconplace', 'iconsize', 'icontone', 'show', 'cover', 'cardhover', 'tap', 'reach', 'leading', 'newwindowmark', 'iconframe', 'round', 'disabled', 'reason', 'spokenlabel', 'ownlook', 'outline', 'current', 'currentmark'] as const;

  declare label: string;
  declare disabled: string;
  declare reason: string;
  declare href: string;
  declare look: string;
  declare emphasis: string;
  declare download: string;
  declare density: string;
  declare reach: string;
  declare leading: string;
  declare gap: string;
  declare align: string;
  declare opens: string;
  declare newwindowlabel: string;
  declare size: string;
  declare weight: string;
  declare tracking: string;
  declare face: string;
  declare case: string;
  declare underline: string;
  declare iconsize: string;
  declare icontone: string;
  declare icon: string;
  declare iconplace: string;
  declare show: string;
  declare cover: string;
  declare cardhover: string;
  declare iconframe: string;
  declare round: string;
  declare outline: string;
  declare ownlook: string;
  declare current: string;
  declare currentmark: string;

  /** What the page put in the picture slot, taken once. */
  #pictures: ChildNode[] | undefined;

  /** What the page put inside the link. A link drawn on a server already holds its anchor: what is in it there is the page's. */
  #heard = new WeakSet<HTMLAnchorElement>();

  /** Raises `press` when the link is followed, so a menu that holds it can close. */
  #tell(link: HTMLAnchorElement): void {
    if (this.#heard.has(link)) return;
    this.#heard.add(link);
    link.addEventListener('click', () => this.raise('press', {}));
  }

  #given(): ChildNode[] {
    const drawn = this.querySelector(':scope > a');
    const from = drawn === null ? [...this.childNodes] : [...drawn.childNodes];
    return from.filter(node => node instanceof Element && node.localName === 'ir-image');
  }

  protected override update(): void {
    this.#pictures ??= this.#given();
    const look = this.choice('look', LOOKS, 'link');
    if (this.#pictures.length > 0) {
      this.#drawPicture();
      return;
    }
    // A button drawn as words alone is only as wide as its words, as `button` is.
    const bare = look === 'button' && this.scaleStep('emphasis', '') === 'text';
    // With reach set to words it is only as tall as its words, with room round it that keeps other targets out of reach (0048, WCAG 2.5.8).
    const short = look === 'link' && this.choice('reach', REACHES, 'tap') === 'words';
    const icon = this.getAttribute('icon') ?? '';
    // An icon alone in a frame of its own, drawn as `button` draws it (`iconframe`).
    const frame = look === 'button' && icon !== '' ? ICON_FRAMES.find(one => one === this.getAttribute('iconframe')) : undefined;
    this.paint(look === 'button' && !bare && frame === undefined ? 'ir:block' : short ? 'ir:inline-flex' : 'ir:inline-block');
    const link = this.inner('a');
    this.#tell(link);
    const href = this.getAttribute('href') ?? '';
    if (href !== '' && isSafeAddress(href)) link.setAttribute('href', href.trim());
    else {
      if (href !== '') console.warn(`InRegisterAi: outside-link left out the address ${JSON.stringify(href)}. Only https:, http:, mailto:, tel:, / and # addresses are used.`);
      link.removeAttribute('href');
    }
    if (this.flag('download')) link.setAttribute('download', '');
    else link.removeAttribute('download');
    disabledLink(link, this.flag('disabled'));
    const fresh = opensNew(this);
    markOpens(link, fresh);
    const iconOnly = frame !== undefined || icon !== '' && this.choice('show', ['words', 'icon-only'] as const, 'words') === 'icon-only';
    // The action colour would paint over a button's own colours, so it is only for the link look (IR136).
    const hover = this.choice('cardhover', CARD_HOVERS, 'none');
    // Where colour alone would mark it, in running words, the check holds the line or a heavy weight (IR162, WCAG 1.4.1).
    const underline = this.choice('underline', ['line', 'hover', 'none'] as const, 'line');
    const lined = look === 'link' && underline === 'line';
    const hovered = look === 'link' && underline === 'hover' ? `${UNDERLINE.replace('ir:underline ', 'ir:hover:underline ir:focus-visible:underline ')}` : '';
    const type = look === 'link' ? `ir:font-ir-body ${this.scaleStep('size', '') === '' ? 'ir:text-ir-size-body' : ''}` : '';
    const steps = `${type} ${this.looks(['size', 'weight', 'tracking', 'face', 'tone', 'gap', 'leading'])} ${this.letterCase()} ${lined ? UNDERLINE : hovered}`;
    const density = look === 'button' ? this.scaleStep('density', '') : '';
    const toned = this.scaleStep('tone', '') !== '';
    const sized = this.scaleStep('size', '') !== '';
    // With no density step the button look has the height and the padding of the brand's buttons, so it stands level with a
    // `button` beside it. Drawn as words alone it keeps the tap height, as `button` does. A step brings its own.
    const { across, down } = padding(this.scaleStep('emphasis', ''));
    const tall = look !== 'button' || density !== '' ? '' : bare ? 'ir:min-h-ir-tap ir:py-ir-2' : `ir:min-h-ir-button ${down}`;
    const wide = iconOnly ? 'ir:min-w-ir-tap ir:justify-center ir:px-ir-2' : bare || look !== 'button' ? '' : `ir:w-full ${density === '' ? across : ''}`;
    const room = `${tall} ${wide}`;
    const own = density !== '' ? stepped(density, this.scaleStep('emphasis', ''), sized) : look === 'button' && sized ? SIZED_BUTTON : LOOK_CLASSES[look];
    // A tone takes the place of the words' own colour.
    const base = !toned ? own : look === 'link' ? own.replace(' ir:text-ir-ink', '') : own.replace(' ir:text-ir-button-ink', '');
    const rounded = look === 'button' ? this.looks(['round', 'outline']) : '';
    const drawn = `${rounded} ${short && !iconOnly ? base.replace('ir:min-h-ir-tap', 'ir:ir-words-target') : base} ${look === 'button' ? this.emphasisClass() : ''} ${room} ${this.flag('cover') ? 'ir:ir-cover' : ''} ${look === 'button' && hover === 'action' ? '' : CARD_HOVER_CLASSES[hover]} ${steps}`;
    const start = !iconOnly && this.choice('align', ['center', 'start'] as const, 'center') === 'start';
    if (frame !== undefined) {
      const room = frame === 'square' ? 'ir:min-h-ir-tap ir:min-w-ir-tap ir:p-ir-2' : 'ir:min-h-ir-tap ir:px-ir-4 ir:py-ir-2';
      const loud = bare && frame === 'square' ? BARE_SYMBOL : `${BUTTON_LOOK} ${this.emphasisClass()}`;
      link.className = `${loud} ir:no-underline ${room} ${this.looks(['round', 'outline', 'tone'])} ${this.flag('cover') ? 'ir:ir-cover' : ''} ${hover === 'action' ? '' : CARD_HOVER_CLASSES[hover]}`.replace(/\s+/g, ' ').trim();
    } else link.className = (start ? startAligned(drawn) : drawn).replace(/\s+/g, ' ').trim();
    this.#markCurrent(link);
    const words = withIcon(this.getAttribute('label') ?? '', icon, this.choice('iconplace', ['start', 'end'] as const, 'start'));
    // The icon's own size and tone. A tone is held readable on the brand's surfaces, so it is not drawn on a filled button.
    const filled = look === 'button' && ['', 'primary', 'danger', 'success', 'warning'].includes(this.scaleStep('emphasis', ''));
    for (const part of words) if (part instanceof HTMLElement && part.hasAttribute('data-ir-icon')) stepIcon(part, this.scaleStep('iconsize', ''), filled ? '' : this.scaleStep('icontone', ''));
    if (start) for (const part of words) if (part instanceof HTMLElement && part.hasAttribute('data-ir-icon')) part.classList.add('ir:self-start', FIRST_LINE);
    // Icon only: the words sit in a span that only a screen reader finds, so the link is named by them.
    if (iconOnly) for (const part of words) if (part instanceof HTMLElement && !part.hasAttribute('data-ir-icon')) part.className = 'ir:sr-only';
    // A new window is told in words for a screen reader, and shown by the brand's symbol where the use has no icon of its own.
    if (fresh) {
      const symbol = icon === '' && this.getAttribute('newwindowmark') !== 'none' ? newWindowIcon() : undefined;
      if (start) symbol?.classList.add('ir:self-start', FIRST_LINE);
      words.push(...(symbol === undefined ? [] : [symbol]), newWindowWords(this));
    }
    this.fillWith(link, words);
    // A fuller name takes the place of the words for a screen reader, with what else the link says after it.
    const label = this.getAttribute('label') ?? '';
    const spoken = spokenName(this, label);
    if (spoken === label) link.removeAttribute('aria-label');
    else link.setAttribute('aria-label', [spoken, ...(fresh ? [this.getAttribute('newwindowlabel') ?? ''] : [])].filter(one => one !== '').join(', '));
    waitingLink(this, link);
  }

  /** `current` says this link is where the person is: said with `aria-current`, and marked as `currentmark` says (0271). */
  #markCurrent(link: HTMLAnchorElement): void {
    const current = this.flag('current');
    if (current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    const mark = this.choice('currentmark', ['bar', 'line', 'fill', 'solid', 'underline', 'beside', ''] as const, '') || (current ? 'line' : '');
    if (mark !== '') link.classList.add(`ir-current-${mark}`);
  }

  /** The picture as the link: the anchor round the picture, then the label and the new window words, if any. */
  #drawPicture(): void {
    this.paint('ir:inline-block ir:max-w-full');
    const link = this.inner('a');
    this.#tell(link);
    const href = this.getAttribute('href') ?? '';
    if (href !== '' && isSafeAddress(href)) link.setAttribute('href', href.trim());
    else {
      if (href !== '') console.warn(`InRegisterAi: outside-link left out the address ${JSON.stringify(href)}. Only https:, http:, mailto:, tel:, / and # addresses are used.`);
      link.removeAttribute('href');
    }
    if (this.flag('download')) link.setAttribute('download', '');
    else link.removeAttribute('download');
    const fresh = opensNew(this);
    markOpens(link, fresh);
    disabledLink(link, this.flag('disabled'));
    link.className = `ir:ir-focus ir:block ir:max-w-full ${this.flag('cover') ? 'ir:ir-cover' : ''}`.trim();
    this.#markCurrent(link);
    const label = this.getAttribute('label') ?? '';
    const words: Node[] = [];
    if (label !== '') {
      const said = document.createElement('span');
      this.setText(said, label);
      said.className = 'ir:block ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink';
      words.push(said);
    }
    const next = [...(this.#pictures ?? []), ...words, ...(fresh ? [newWindowWords(this)] : [])];
    // The same picture in the same place is left where it is, so drawing again takes nothing out (issue 184).
    if (next.length !== link.childNodes.length || next.some((one, index) => link.childNodes[index] !== one)) link.replaceChildren(...next);
  }
}

reflect(IrOutsideLink);
