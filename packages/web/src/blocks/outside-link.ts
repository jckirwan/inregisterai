import { IrBlock, reflect } from './base.ts';
import { BUTTON_LOOK } from './button.ts';
import { isSafeAddress } from '../address.ts';

const LOOKS = ['link', 'button'] as const;

const LOOK_CLASSES: Readonly<Record<(typeof LOOKS)[number], string>> = {
  link: 'ir:ir-focus ir:inline-flex ir:min-h-ir-tap ir:items-center ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink ir:underline ir:decoration-(length:--rule-width) ir:underline-offset-(--space-1)',
  button: `${BUTTON_LOOK} ir:w-full ir:min-h-ir-tap ir:px-ir-4 ir:py-ir-2 ir:no-underline`,
};

/**
 * `ir-outside-link`: goes to an address on another site, or gets a file. Props: `href`, `look`, `download`. Text slot: `label`.
 *
 * It draws a real `<a href>`. Unlike `link`, the address is not a page of this site, so the check cannot know it exists.
 * Only an address that starts with `https:`, `http:`, `mailto:`, `tel:`, `/` or `#` is used. Any other address leaves
 * the link with no `href`, with a warning on the console. With `look` set to `button` it is drawn like a button,
 * and it still goes somewhere: it is a link, not a button.
 */
export class IrOutsideLink extends IrBlock {
  static readonly observedAttributes = ['label', 'href', 'look', 'download', 'tap'] as const;

  declare label: string;
  declare href: string;
  declare look: string;
  declare download: string;

  protected override update(): void {
    const look = this.choice('look', LOOKS, 'link');
    this.paint(look === 'button' ? 'ir:block' : 'ir:inline-block');
    const link = this.inner('a');
    const href = this.getAttribute('href') ?? '';
    if (href !== '' && isSafeAddress(href)) link.setAttribute('href', href.trim());
    else {
      if (href !== '') console.warn(`InRegisterAi: outside-link left out the address ${JSON.stringify(href)}. Only https:, http:, mailto:, tel:, / and # addresses are used.`);
      link.removeAttribute('href');
    }
    if (this.flag('download')) link.setAttribute('download', '');
    else link.removeAttribute('download');
    link.className = LOOK_CLASSES[look];
    link.textContent = this.getAttribute('label') ?? '';
  }
}

reflect(IrOutsideLink);
