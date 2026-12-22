import { IrBlock, reflect } from './base.ts';
import { BUTTON_FRAME, BUTTON_LOOK } from './button.ts';
import { CARD_HOVERS, CARD_HOVER_CLASSES } from './card-hover.ts';
import { stepIcon, withIcon } from './icons.ts';
import { isSafeAddress } from '../address.ts';
import { markOpens, newWindowIcon, newWindowWords, opensNew } from './opens.ts';

const LOOKS = ['link', 'button'] as const;

const LOOK_CLASSES: Readonly<Record<(typeof LOOKS)[number], string>> = {
  link: 'ir:ir-focus ir:inline-flex ir:min-h-ir-tap ir:items-center ir:gap-ir-2 ir:text-ir-ink',
  button: `${BUTTON_LOOK} ir:min-h-ir-tap ir:py-ir-2 ir:no-underline`,
};

/** The button look with a size of words of its own, so the brand's button size does not fight it. */
const SIZED_BUTTON = `${BUTTON_FRAME} ir:min-h-ir-tap ir:py-ir-2 ir:no-underline`;

/** The line under a link's words: the brand's rule width, set below the words by a step of space. */
const UNDERLINE = 'ir:underline ir:decoration-(length:--rule-width) ir:underline-offset-(--link-underline-offset)';

/**
 * `ir-outside-link`: goes to an address on another site, or gets a file. Props: `href`, `look`, `emphasis`, `download`,
 * `opens`, `size`, `weight`, `face`, `case`, `underline`, `icon`, `iconplace`, `iconsize`, `icontone`, `show`, `cover` and
 * `cardhover`. Text slots: `label`, `newwindowlabel`. Slot: `picture`, one `image`.
 *
 * It draws a real `<a href>`. Unlike `link`, the address is not a page of this site, so the check cannot know it exists.
 * Only an address that starts with `https:`, `http:`, `mailto:`, `tel:`, `/` or `#` is used. Any other address leaves
 * the link with no `href`, with a warning on the console. With `look` set to `button` it is drawn like a button, at the
 * step of `emphasis` it is given, and it still goes somewhere: it is a link, not a button. Emphasis is drawn only on the
 * button look; the check refuses it on the link look (IR136).
 *
 * With `show` set to `icon-only` the words are hidden from the eye and stay for a screen reader, so the link is still named
 * by them, and it is at least the brand's tap size each way. With no icon the words are shown, so the link is never empty.
 * `cover` and `cardhover` work as they do on `link`.
 *
 * With `opens: new` the address opens in a new window, as on `link` (see `opens.ts`): `rel="noopener noreferrer"`, the words
 * of `newwindowlabel` after the label for a screen reader, and the brand's new window symbol after the words when the use
 * names no icon of its own. With no `newwindowlabel` the link opens here (IR136).
 *
 * With an `image` in its `picture` slot the picture is the link (issue 268). The anchor holds the picture, so the link is named by
 * the picture's alt text, and `label`, if given, after it. It takes no look of words: no line, no colour of its own, only the
 * brand's focus ring round the picture. The check refuses a link with no label and no picture with alt text (IR218). The image
 * draws only the picture: where the link goes is the page's, such as a registered picture's own file from `picture-file`.
 *
 * `size`, `weight` and `face` are steps of the brand's scales, and `case` a fixed list. With `underline: none` the link
 * look drops its line, which the check allows only with a bold or heavy weight, so the link is still marked by something
 * other than colour (WCAG 1.4.1). Without that weight the line stays. `iconsize` and `icontone` are steps of the icon and
 * tone scales for the icon alone.
 */
export class IrOutsideLink extends IrBlock {
  static readonly observedAttributes = ['label', 'href', 'look', 'emphasis', 'download', 'opens', 'newwindowlabel', 'size', 'weight', 'face', 'case', 'underline', 'icon', 'iconplace', 'iconsize', 'icontone', 'show', 'cover', 'cardhover', 'tap'] as const;

  declare label: string;
  declare href: string;
  declare look: string;
  declare emphasis: string;
  declare download: string;
  declare opens: string;
  declare newwindowlabel: string;
  declare size: string;
  declare weight: string;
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

  /** What the page put in the picture slot, taken once. */
  #pictures: ChildNode[] | undefined;

  /** What the page put inside the link. A link drawn on a server already holds its anchor: what is in it there is the page's. */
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
    this.paint(look === 'button' && !bare ? 'ir:block' : 'ir:inline-block');
    const link = this.inner('a');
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
    const icon = this.getAttribute('icon') ?? '';
    const iconOnly = icon !== '' && this.choice('show', ['words', 'icon-only'] as const, 'words') === 'icon-only';
    // The action colour would paint over a button's own colours, so it is only for the link look (IR136).
    const hover = this.choice('cardhover', CARD_HOVERS, 'none');
    // The line goes only where a heavy weight still marks the link without colour (WCAG 1.4.1). A button look has none.
    const heavy = ['bold', 'heavy'].includes(this.scaleStep('weight', ''));
    const lined = look === 'link' && !(heavy && this.choice('underline', ['line', 'none'] as const, 'line') === 'none');
    const type = look === 'link' ? `ir:font-ir-body ${this.scaleStep('size', '') === '' ? 'ir:text-ir-size-body' : ''}` : '';
    const steps = `${type} ${this.looks(['size', 'weight', 'face'])} ${this.letterCase()} ${lined ? UNDERLINE : ''}`;
    const room = iconOnly ? 'ir:min-w-ir-tap ir:justify-center ir:px-ir-2' : bare ? '' : look === 'button' ? 'ir:w-full ir:px-ir-4' : '';
    const base = look === 'button' && this.scaleStep('size', '') !== '' ? SIZED_BUTTON : LOOK_CLASSES[look];
    link.className = `${base} ${look === 'button' ? this.emphasisClass() : ''} ${room} ${this.flag('cover') ? 'ir:ir-cover' : ''} ${look === 'button' && hover === 'action' ? '' : CARD_HOVER_CLASSES[hover]} ${steps}`.replace(/\s+/g, ' ').trim();
    const words = withIcon(this.getAttribute('label') ?? '', icon, this.choice('iconplace', ['start', 'end'] as const, 'start'));
    // The icon's own size and tone. A tone is held readable on the brand's surfaces, so it is not drawn on a filled button.
    const filled = look === 'button' && ['', 'primary', 'danger', 'success', 'warning'].includes(this.scaleStep('emphasis', ''));
    for (const part of words) if (part instanceof HTMLElement && part.hasAttribute('data-ir-icon')) stepIcon(part, this.scaleStep('iconsize', ''), filled ? '' : this.scaleStep('icontone', ''));
    // Icon only: the words sit in a span that only a screen reader finds, so the link is named by them.
    if (iconOnly) for (const part of words) if (part instanceof HTMLElement && !part.hasAttribute('data-ir-icon')) part.className = 'ir:sr-only';
    // A new window is told in words for a screen reader, and shown by the brand's symbol where the use has no icon of its own.
    if (fresh) words.push(...(icon === '' ? [newWindowIcon()] : []), newWindowWords(this));
    link.replaceChildren(...words);
  }

  /** The picture as the link: the anchor round the picture, then the label and the new window words, if any. */
  #drawPicture(): void {
    this.paint('ir:inline-block ir:max-w-full');
    const link = this.inner('a');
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
    link.className = `ir:ir-focus ir:block ir:max-w-full ${this.flag('cover') ? 'ir:ir-cover' : ''}`.trim();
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
