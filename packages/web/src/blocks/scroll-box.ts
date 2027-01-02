import { sizeBox } from './inline.ts';
import { IrBlock, reflect } from './base.ts';
import { stopWhenNeeded } from './tab-stop.ts';

/** The look of the box. Every value is a brand setting. */
const BOX = 'ir:min-w-0 ir:overflow-auto';

const LOOKS = ['framed', 'bare'] as const;
const HEIGHTS = ['max', 'rest', 'all'] as const;
const BARS = ['thin', 'auto', 'hover'] as const;
/** The browser's own scroll bar: thin, at its usual width, or thin and seen only under a pointer or with focus inside. */
const BAR_CLASSES: Readonly<Record<(typeof BARS)[number], string>> = {
  thin: 'ir:[scrollbar-color:var(--color-muted)_transparent] ir:[scrollbar-width:thin]',
  auto: 'ir:[scrollbar-color:var(--color-muted)_transparent]',
  hover: 'ir:[scrollbar-width:thin] ir:ir-bar-on-hover',
};
/** It takes what the others in its column leave, in place of growing to the brand's greatest height. */
const REST = 'ir:ir-rest';

/**
 * Framed has an edge and room inside it. Bare has neither, so what is in it is flush with its sides: its own ring and the rings
 * of what is in it are drawn inside their boxes, where the scrolling cannot clip them.
 */
const LOOK_CLASSES: Readonly<Record<(typeof LOOKS)[number], string>> = {
  framed: 'ir:ir-focus ir:ir-frame-rule ir:rounded-ir-card ir:p-ir-3',
  bare: 'ir:ir-focus-inset ir:[&_*]:ir-focus-inset',
};

/**
 * The fade above the end: a strip that stays at the bottom of the box as it scrolls, from the colour of the surface the box sits on
 * (`--ir-fade`, set by `ir-fade-<step>` from the brand) to clear. It takes no room of its own: it lies over the last of what is
 * in view, and over the box's own room below the words, down to its edge. It is not drawn in forced colours. It is gone once the box is scrolled to its end, so the last words are never covered.
 */
const FADE =
  "ir:ir-fade-end ir:ir-fade-framed-end ir:after:content-['']";

/** A bare box has no room of its own to reach past, so its fade is as wide as what it holds and ends where that does, inside its ring when it has one. */
const BARE_FADE = FADE.replace('ir:ir-fade-framed-end', 'ir:ir-fade-bare-end');

/** The fade below the start, drawn as the one above the end is, and gone while the box is at its start. */
const START_FADE =
  "ir:ir-fade-start ir:ir-fade-framed-start ir:forced-colors:before:hidden";
const BARE_START_FADE = START_FADE.replace('ir:ir-fade-framed-start', 'ir:before:top-0');

/**
 * `ir-scroll-box`: an area that scrolls inside itself. Props: `look`, `height`, `contentwidth`, `follow`, `fade` (a step of the surface scale: the surface the box sits on, for a
 * fade above its end). Text slot: `label` (required). Slot: `body` (its children).
 *
 * A box that scrolls must be reachable from the keyboard, and something that can be reached must have a name.
 * So the label is required, and it is what a screen reader calls the area. How tall the box may grow is a setting.
 *
 * With `contentwidth`, a step of the frame scale, what is in it is at least that wide, so a group of rows scrolls sideways on a
 * phone and does not squeeze. With `height: all` it is as tall as what is in it, so it scrolls sideways only.
 *
 * With `look: bare`, it has no frame and no room of its own.
 *
 * With `follow`, it starts scrolled to its end and stays there as what it holds grows, as a chat does, unless the person has
 * scrolled up; scrolling back to the end follows again.
 *
 * With `tabstop: needed`, the box is a Tab stop only while it overflows and nothing in it can be reached with the keyboard.
 * `scrollbar` picks the browser's bar: thin, its usual width, or thin and seen on hover and focus.
 * `scrollbarstays` is how long that last one stays once the pointer has gone, a step of the brand's times. With `fadestart` beside
 * `fade`, the words fade at the start too.
 *
 * With `fade`, the words fade out above the end of the box, to show there is more, in the colour of the surface named. The fade
 * goes once the box is scrolled to its end, and is not drawn when everything fits.
 */
export class IrScrollBox extends IrBlock {
  static readonly observedAttributes = ['fade', 'follow', 'label', 'look', 'height', 'contentwidth', 'boxwidth', 'boxheight', 'tabstop', 'scrollbar', 'fadestart', 'scrollbarstays'] as const;

  declare fade: string;
  declare label: string;
  declare follow: string;
  declare tabstop: string;
  declare scrollbar: string;
  declare fadestart: string;
  declare scrollbarstays: string;

  #needed: (() => void) | undefined;

  #listening = false;

  /** Marks the box `data-ir-end` when there is nothing more to scroll to, so the fade goes. */
  readonly #atEnd = (): void => {
    const end = this.scrollHeight - this.clientHeight - this.scrollTop <= 1;
    this.toggleAttribute('data-ir-end', end);
    if (this.flag('fadestart')) this.toggleAttribute('data-ir-start', this.scrollTop <= 1);
    this.#sides();
  };

  /**
   * With `fade`, a box that scrolls sideways fades at each side that has more, by a mask written on it, so a box that never
   * asks adds nothing to the stylesheet. Not while it holds the focus, whose ring a mask would fade, nor in forced colours.
   */
  readonly #sides = (): void => {
    // With no fade the box is not measured, since asking its widths has the browser lay the page out.
    if (this.scaleStep('fade', '') === '') {
      if (this.style.maskImage !== '') this.style.removeProperty('mask-image');
      return;
    }
    const most = this.scrollWidth - this.clientWidth;
    const rtl = most > 1 && getComputedStyle(this).direction === 'rtl';
    const from = Math.abs(this.scrollLeft);
    const off = most <= 1 || this.matches(':focus-within') || (typeof matchMedia === 'function' && matchMedia('(forced-colors: active)').matches);
    const before = !off && from > 1;
    const after = !off && from < most - 1;
    const [left, right] = rtl ? [after, before] : [before, after];
    if (!left && !right) {
      if (this.style.maskImage !== '') this.style.removeProperty('mask-image');
      return;
    }
    this.style.setProperty('mask-image', `linear-gradient(to right, ${left ? 'transparent, currentColor var(--space-6)' : 'currentColor'}, ${right ? 'currentColor calc(100% - var(--space-6)), transparent' : 'currentColor'})`);
  };

  /** Whether it stays at its end: true until a person scrolls up, and again once they scroll back down. */
  #pinned = true;
  #following: (() => void) | undefined;

  readonly #scrolled = (): void => {
    this.#pinned = this.scrollHeight - this.clientHeight - this.scrollTop <= 2;
  };

  /** Goes to the end, unless the person has scrolled up. */
  readonly #toEnd = (): void => {
    if (this.#pinned) this.scrollTop = this.scrollHeight;
  };

  /** Starts, or stops, keeping the box at its end as what it holds grows: rows added, words that stream in, a picture that loads. */
  #follow(on: boolean): void {
    if (on === (this.#following !== undefined)) return;
    if (!on) {
      this.#following?.();
      this.#following = undefined;
      return;
    }
    this.#pinned = true;
    this.addEventListener('scroll', this.#scrolled, { passive: true });
    this.addEventListener('load', this.#toEnd, true);
    const grown = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(this.#toEnd);
    grown?.observe(this, { childList: true, subtree: true, characterData: true });
    // The box itself, as when a keyboard opens or a window narrows, and the blocks in it once they have been drawn.
    const sized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => requestAnimationFrame(this.#toEnd));
    sized?.observe(this);
    for (const child of this.children) sized?.observe(child);
    const added = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(() => {
      for (const child of this.children) sized?.observe(child);
    });
    added?.observe(this, { childList: true });
    this.#following = () => {
      this.removeEventListener('scroll', this.#scrolled);
      this.removeEventListener('load', this.#toEnd, true);
      for (const watch of [grown, sized, added]) watch?.disconnect();
    };
    this.#toEnd();
  }

  protected override update(): void {
    const fade = this.scaleStep('fade', '');
    const look = this.choice('look', LOOKS, 'framed');
    const height = this.choice('height', HEIGHTS, 'max');
    // One column, at least the step asked for wide, so the box scrolls sideways where it is narrower.
    const wide = this.space(['contentwidth']);
    const boxWidth = this.space(['boxwidth']);
    const boxHeight = this.space(['boxheight']);
    // A height of its own takes the place of the brand's greatest one.
    sizeBox(this, boxWidth !== '', boxHeight !== '');
    const own = `${boxWidth} ${boxHeight} `;
    const sized = `${wide === '' ? 'ir:block' : `ir:grid ir:ir-content-wide ${wide}`} ${height === 'all' || boxHeight !== '' ? '' : 'ir:max-h-ir-scroll '}${own}${BOX} ${BAR_CLASSES[this.choice('scrollbar', BARS, 'thin')]}${height === 'rest' ? ` ${REST}` : ''}`;
    const box = `${sized} ${LOOK_CLASSES[look]}`;
    // The fade reaches past the room of the box to its edges.
    const start = this.flag('fadestart') ? ` ${look === 'bare' ? BARE_START_FADE : START_FADE}` : '';
    this.paint(fade === '' ? box : `${box} ir-fade-${fade} ${look === 'bare' ? BARE_FADE : FADE}${start}`);
    if (fade !== '' && !this.#listening) {
      this.#listening = true;
      this.addEventListener('scroll', this.#atEnd, { passive: true });
      this.addEventListener('focusin', this.#atEnd);
      // After the focus has left, so the box no longer says it holds it.
      this.addEventListener('focusout', () => setTimeout(this.#atEnd));
      if (typeof ResizeObserver !== 'undefined') {
        // The box, and what is in it, which may grow as the blocks there are drawn.
        const sized = new ResizeObserver(this.#atEnd);
        for (const one of [this, ...this.children]) sized.observe(one);
      }
      this.watchChildren(this.#atEnd);
    }
    if (fade !== '') this.#atEnd();
    else {
      this.removeAttribute('data-ir-end');
      this.removeAttribute('data-ir-start');
      this.#sides();
    }
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.dataset.irMissing = 'label';
      this.removeAttribute('role');
      this.removeAttribute('aria-label');
      this.removeAttribute('tabindex');
      return;
    }
    delete this.dataset.irMissing;
    this.#follow(this.flag('follow'));
    this.setAttribute('role', 'region');
    this.setAttribute('aria-label', label);
    if (this.choice('tabstop', ['always', 'needed'] as const, 'always') === 'needed') this.#needed ??= stopWhenNeeded(this);
    else {
      this.#needed?.();
      this.#needed = undefined;
      this.tabIndex = 0;
    }
  }
}

reflect(IrScrollBox);
