import { isSafeAddress } from '../address.ts';
import { routeOf } from '../routing.ts';
import { IrBlock, reflect } from './base.ts';
import { CARD_HOVERS, CARD_HOVER_CLASSES } from './card-hover.ts';
import { onAddress } from './address-watch.ts';
import { badgeSteps, BADGE_LOOK } from './badge.ts';
import { disabledLink } from './disabled-link.ts';
import { describeBy, descriptionOf, spokenName } from './described.ts';
import { drawIcon, stepIcon, withIcon } from './icons.ts';
import { NAV_ITEM, NAV_LINE } from './nav-look.ts';
import { asHeading } from './link-heading.ts';
import { markOpens, newWindowIcon, newWindowWords, opensNew } from './opens.ts';

const REACHES = ['tap', 'words'] as const;
const UNDERLINES = ['line', 'hover', 'none'] as const;
const CURRENT_MARKS = ['bar', 'line', 'fill'] as const;

/**
 * `ir-link`: goes to another page. Props: `to` (a route), `size`, `weight`, `face`, `tone`, `tracking`, `leading` (as `text` has it, also per screen), `case`, `icon`, `iconplace`, `iconalone`, `currenticon`, `badgecount`, `badgeplace`, `badgetone`, `cover`, `cardhover` and `opens`. Text slots: `label`, `badgelabel`, `newwindowlabel`.
 *
 * With `disabled` it has no address, is still said as a link and says its `reason`. `underline` says when its line shows, with
 * `hover` and `none` only on bold or heavy words. `currentmark` says how the current link is marked.
 *
 * With `cover` the link lays an empty layer over the card it sits in, so a press anywhere on the card follows it. With a `tone`
 * of its own too, it keeps that tone when it goes to the page being shown, since its words are the card's. The link
 * keeps its own words and focus ring, and the card lifts every other control above the layer. With `cardhover` it reacts
 * when its card is hovered or has focus inside it.
 *
 * With `opens: new` the page opens in a new window (see `opens.ts`): `rel="noopener noreferrer"`, the words of
 * `newwindowlabel` after the label for a screen reader, and the brand's new window symbol after the words when the use names
 * no icon of its own. A client router never takes such a link. With no `newwindowlabel` it opens here (IR136).
 *
 * It draws a real `<a href>`, so a normal load always works. An app may catch the click and change
 * page without a full reload.
 *
 * A plain click first raises a cancelable `navigate` event with `detail.to`. A client router that takes the link calls `preventDefault()`,
 * and the block then leaves the click alone. Otherwise the browser follows the link. New tab, middle click and copy link are never touched. A link to the page being shown is marked with `aria-current="page"`,
 * unless a behaviour that marks the current item works over it and says so with `data-ir-current-by` (0055).
 */
export class IrLink extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['label', 'spokenlabel', 'description', 'to', 'size', 'weight', 'face', 'tone', 'tracking', 'leading', 'case', 'icon', 'iconplace', 'cover', 'cardhover', 'opens', 'newwindowlabel', 'tap', 'reach', 'iconalone', 'badgecount', 'badgelabel', 'badgeplace', 'badgetone', 'currenticon', 'iconsize', 'icontone', 'disabled', 'reason', 'underline', 'currentmark', 'gradient', 'rank'] as const;

  declare label: string;
  declare disabled: string;
  declare reason: string;
  declare underline: string;
  declare currentmark: string;
  declare iconalone: string;
  declare currenticon: string;
  declare iconsize: string;
  declare icontone: string;
  declare badgecount: string;
  declare badgelabel: string;
  declare badgeplace: string;
  declare badgetone: string;
  declare reach: string;
  declare to: string;
  declare tracking: string;
  declare leading: string;
  declare case: string;
  declare icon: string;
  declare iconplace: string;
  declare cover: string;
  declare cardhover: string;
  declare opens: string;
  declare newwindowlabel: string;

  #watched: HTMLAnchorElement | undefined;
  #stop: (() => void) | undefined;

  override connectedCallback(): void {
    super.connectedCallback();
    // Whoever moves the address, a link, Back or the site's own router, the current item follows it.
    this.#stop ??= onAddress(this.ownerDocument.defaultView, () => this.#mark());
  }

  disconnectedCallback(): void {
    this.#stop?.();
    this.#stop = undefined;
  }

  /** `aria-current` for the address as it is now. One owner per ARIA attribute (0055): a behaviour such as mark-current says so on the link. */
  #mark(): void {
    const link = this.#watched;
    if (link === undefined || this.dataset.irCurrentBy !== undefined) return;
    const to = link.getAttribute('href');
    if (to !== null && to !== '' && routeOf(to) === routeOf(this.ownerDocument.location.pathname)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  /**
   * The count after the words, in a badge at the end of the line unless `badgeplace` says beside the words, and the words for what it counts, unseen. The spaces are
   * real, so the link is named "Inbox 3 unread": what is seen is part of what is heard (WCAG 2.5.3).
   */
  #counted(count: number, said: string, place: 'end' | 'words' | 'start'): Node[] {
    const badge = document.createElement('span');
    const tone = this.scaleStep('badgetone', '');
    badge.className = `${tone === '' ? BADGE_LOOK : `${BADGE_LOOK} ir-wash-${tone}`} ${badgeSteps(() => '', 'ir:h-(--badge-height)')} ${place === 'end' ? 'ir:ms-auto' : ''} ir:inline-flex ir:min-w-(--badge-height) ir:items-center ir:justify-center ir:px-ir-2`.replace(/\s+/g, ' ').trim();
    badge.dataset.irCount = '';
    badge.textContent = new Intl.NumberFormat(this.locale()).format(count);
    const heard = document.createElement('span');
    heard.className = 'ir:sr-only';
    heard.textContent = said;
    const parts = [badge, document.createTextNode(' '), heard];
    return place === 'start' ? [...parts, document.createTextNode(' ')] : [document.createTextNode(' '), ...parts];
  }

  protected override update(): void {
    // With reach set to words it is only as tall as its words, held by the spacing exception the gate measures (0048).
    const short = this.choice('reach', REACHES, 'tap') === 'words';
    this.paint(short ? 'ir:inline-flex' : 'ir:inline-block');
    const link = this.inner('a');
    asHeading(this);
    const asked = this.getAttribute('to');
    // The same rule as an outside link and rich text: a script or another place in disguise gets no address.
    const safe = asked === null || asked === '' || isSafeAddress(asked);
    if (!safe) console.warn(`InRegisterAi: link left out the address ${JSON.stringify(asked)}. Only https:, http:, mailto:, tel:, / and # addresses are used.`);
    const to = safe ? asked : null;
    if (to === null || to === '') link.removeAttribute('href');
    else link.setAttribute('href', to.trim());
    disabledLink(link, this.flag('disabled'));
    // A link keeps its underline whatever its tone, so colour alone never marks it (WCAG 1.4.1). One exception (0065): inside a
    // `<nav>` the brand's `--nav-link-line-colour` may say `transparent`, since a link in a navigation is known by where it sits.
    // The rule is CSS keyed on the navigation element, so the link reads nothing around it.
    const icon = this.getAttribute('icon') ?? '';
    // With iconalone the icon is all that shows: the words stay, out of sight, as the link's name.
    const alone = icon !== '' && this.flag('iconalone');
    // A count stands at the end of the line, so the link takes the whole line, unless it sits beside the words.
    const count = this.count('badgecount') ?? 0;
    const said = this.getAttribute('badgelabel') ?? '';
    const counted = count !== 0 && said !== '';
    const placed = this.choice('badgeplace', ['end', 'words', 'start'] as const, 'end');
    const atEnd = counted && placed === 'end';
    // With no line at rest, only a heavy weight marks the link without colour (WCAG 1.4.1), so without one the line stays.
    const heavy = ['bold', 'heavy'].includes(this.scaleStep('weight', ''));
    const underline = heavy ? this.choice('underline', UNDERLINES, 'line') : 'line';
    const lined = underline === 'line' ? 'ir:underline' : underline === 'hover' ? 'ir:no-underline ir:hover:underline ir:focus-visible:underline' : 'ir:no-underline';
    const mark = this.choice('currentmark', [...CURRENT_MARKS, ''] as const, '');
    const current0 = mark === '' ? '' : `ir-current-${mark}`;
    link.className = `ir:ir-focus ${atEnd ? 'ir:flex' : 'ir:inline-flex'} ${alone ? 'ir:min-w-ir-tap ir:justify-center' : ''} ${short ? '' : 'ir:min-h-ir-tap'} ir:items-center ir:gap-ir-2 ir:font-ir-body ${this.scaleStep('size', '') === '' ? 'ir:text-ir-size-body' : ''} ${this.scaleStep('tone', '') === '' ? 'ir:text-ir-ink' : ''} ${this.looks(['size', 'weight', 'face', 'tone', 'tracking', 'leading'])} ${this.hasAttribute('leading') ? '' : 'ir:leading-(--body-leading,inherit)'} ${this.letterCase()} ${lined} ${current0} ${NAV_LINE} ${NAV_ITEM} ir:decoration-(length:--rule-width) ir:decoration-(color:--link-line-colour) ir:underline-offset-(--link-underline-offset) ${this.flag('cover') && this.scaleStep('tone', '') !== '' ? '' : 'ir:aria-[current=page]:text-ir-muted'} ir:aria-[current=page]:no-underline ${this.flag('cover') ? 'ir:ir-cover' : ''} ${this.flag('gradient') ? 'ir:ir-words-fill' : ''} ${CARD_HOVER_CLASSES[this.choice('cardhover', CARD_HOVERS, 'none')]}`;
    // The words sit in a span of their own when an icon is drawn beside them. The icon is hidden from a screen reader, so the link is named by its words alone.
    const place = this.choice('iconplace', ['start', 'end', 'top'] as const, 'start');
    const words = withIcon(this.getAttribute('label') ?? '', icon, place === 'end' ? 'end' : 'start');
    if (icon !== '' && place === 'top') link.classList.add('ir:flex-col');
    if (alone) words.find((part): part is HTMLSpanElement => part.textContent === this.getAttribute('label'))?.classList.add('ir:sr-only');
    // Both icons are drawn and the stylesheet shows one by the link's `aria-current`, whoever sets it.
    const current = icon === '' ? '' : (this.getAttribute('currenticon') ?? '');
    if (current !== '') {
      const at = words.findIndex(part => part instanceof HTMLElement && part.textContent !== this.getAttribute('label'));
      const usual = words[at] as HTMLElement;
      const filled = drawIcon(current);
      usual.dataset.irWhen = 'usual';
      filled.dataset.irWhen = 'current';
      words.splice(at + 1, 0, filled);
    }
    const big = this.scaleStep('iconsize', '');
    const toned = this.scaleStep('icontone', '');
    for (const part of words) if (part instanceof HTMLElement && part.hasAttribute('data-ir-icon')) stepIcon(part, big, toned);
    // A second line stands under the words, in one column with them.
    const second = descriptionOf(this);
    if (second !== undefined) {
      const at = words.findIndex(part => part.textContent === this.getAttribute('label'));
      const column = document.createElement('span');
      column.className = 'ir:flex ir:flex-col';
      column.append(words[at] as Node, second);
      words[at] = column;
    }
    if (counted) {
      const parts = this.#counted(count, said, placed);
      if (placed === 'start') words.unshift(...parts);
      else words.push(...parts);
    }
    const fresh = opensNew(this);
    markOpens(link, fresh);
    // A new window is told in words for a screen reader, and shown by the brand's symbol where the use has no icon of its own.
    if (fresh) words.push(...(icon === '' ? [newWindowIcon()] : []), newWindowWords(this));
    this.fillWith(link, words);
    describeBy(link, second);
    // The name is the words, fuller ones if given, with what else the link says after them, and not the second line.
    const spoken = spokenName(this, this.getAttribute('label') ?? '');
    if (second === undefined && spoken === this.getAttribute('label')) link.removeAttribute('aria-label');
    else link.setAttribute('aria-label', [spoken, ...(counted ? [new Intl.NumberFormat(this.locale()).format(count), said] : []), ...(fresh ? [this.getAttribute('newwindowlabel') ?? ''] : [])].filter(one => one !== '').join(', '));
    const first = this.#watched !== link;
    this.#watched = link;
    this.#mark();
    if (first) {
      // A client router listens for `navigate` and takes the link. A plain click is the only one offered: new tab, middle click and the like stay the browser's.
      link.addEventListener('click', event => {
        const route = this.getAttribute('to') ?? '';
        if (route !== '' && !isSafeAddress(route)) return;
        if (route === '' || opensNew(this) || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const asked = new CustomEvent('navigate', { bubbles: true, composed: true, cancelable: true, detail: { to: route } });
        if (!this.dispatchEvent(asked)) event.preventDefault();
      });
    }
  }
}

reflect(IrLink);
