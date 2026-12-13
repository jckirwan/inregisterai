import { IrBlock, reflect } from './base.ts';
import { BUTTON_LOOK } from './button.ts';
import { CARD_HOVERS, CARD_HOVER_CLASSES } from './card-hover.ts';
import { withIcon } from './icons.ts';
import { isSafeAddress } from '../address.ts';

const LOOKS = ['link', 'button'] as const;

const LOOK_CLASSES: Readonly<Record<(typeof LOOKS)[number], string>> = {
  link: 'ir:ir-focus ir:inline-flex ir:min-h-ir-tap ir:items-center ir:gap-ir-2 ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink ir:underline ir:decoration-(length:--rule-width) ir:underline-offset-(--space-1)',
  button: `${BUTTON_LOOK} ir:min-h-ir-tap ir:py-ir-2 ir:no-underline`,
};

/**
 * `ir-outside-link`: goes to an address on another site, or gets a file. Props: `href`, `look`, `emphasis`, `download`, `icon`,
 * `iconplace`, `show`, `cover` and `cardhover`. Text slot: `label`.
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
 */
export class IrOutsideLink extends IrBlock {
  static readonly observedAttributes = ['label', 'href', 'look', 'emphasis', 'download', 'icon', 'iconplace', 'show', 'cover', 'cardhover', 'tap'] as const;

  declare label: string;
  declare href: string;
  declare look: string;
  declare emphasis: string;
  declare download: string;
  declare icon: string;
  declare iconplace: string;
  declare show: string;
  declare cover: string;
  declare cardhover: string;

  protected override update(): void {
    const look = this.choice('look', LOOKS, 'link');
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
    const icon = this.getAttribute('icon') ?? '';
    const iconOnly = icon !== '' && this.choice('show', ['words', 'icon-only'] as const, 'words') === 'icon-only';
    // The action colour would paint over a button's own colours, so it is only for the link look (IR136).
    const hover = this.choice('cardhover', CARD_HOVERS, 'none');
    const room = iconOnly ? 'ir:min-w-ir-tap ir:justify-center ir:px-ir-2' : bare ? '' : look === 'button' ? 'ir:w-full ir:px-ir-4' : '';
    link.className = `${LOOK_CLASSES[look]} ${look === 'button' ? this.emphasisClass() : ''} ${room} ${this.flag('cover') ? 'ir:ir-cover' : ''} ${look === 'button' && hover === 'action' ? '' : CARD_HOVER_CLASSES[hover]}`;
    const words = withIcon(this.getAttribute('label') ?? '', icon, this.choice('iconplace', ['start', 'end'] as const, 'start'));
    // Icon only: the words sit in a span that only a screen reader finds, so the link is named by them.
    if (iconOnly) for (const part of words) if (part instanceof HTMLElement && !part.hasAttribute('data-ir-icon')) part.className = 'ir:sr-only';
    link.replaceChildren(...words);
  }
}

reflect(IrOutsideLink);
