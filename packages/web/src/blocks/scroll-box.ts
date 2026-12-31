import { sizeBox } from './inline.ts';
import { IrBlock, reflect } from './base.ts';

/** The look of the box. Every value is a brand setting. */
const BOX = 'ir:min-w-0 ir:overflow-auto ir:[scrollbar-color:var(--color-muted)_transparent] ir:[scrollbar-width:thin]';

const LOOKS = ['framed', 'bare'] as const;
const HEIGHTS = ['max', 'rest', 'all'] as const;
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
  "ir:after:pointer-events-none ir:after:sticky ir:after:-bottom-ir-3 ir:after:-mx-ir-3 ir:after:-mt-ir-5 ir:after:block ir:after:h-ir-5 ir:after:bg-linear-to-t ir:after:from-(--ir-fade) ir:after:to-transparent ir:after:content-[''] ir:data-ir-end:after:invisible ir:forced-colors:after:hidden";

/** A bare box has no room of its own to reach past, so its fade is as wide as what it holds and ends where that does, inside its ring when it has one. */
const BARE_FADE = FADE.replace('ir:after:-bottom-ir-3 ir:after:-mx-ir-3', 'ir:after:bottom-0 ir:focus-visible:after:bottom-(--tier-border-width) ir:focus-visible:after:mx-(--tier-border-width)');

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
 * With `fade`, the words fade out above the end of the box, to show there is more, in the colour of the surface named. The fade
 * goes once the box is scrolled to its end, and is not drawn when everything fits.
 */
export class IrScrollBox extends IrBlock {
  static readonly observedAttributes = ['fade', 'follow', 'label', 'look', 'height', 'contentwidth', 'boxwidth', 'boxheight'] as const;

  declare fade: string;
  declare label: string;
  declare follow: string;

  #listening = false;

  /** Marks the box `data-ir-end` when there is nothing more to scroll to, so the fade goes. */
  readonly #atEnd = (): void => {
    const end = this.scrollHeight - this.clientHeight - this.scrollTop <= 1;
    this.toggleAttribute('data-ir-end', end);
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
    const sized = `${wide === '' ? 'ir:block' : `ir:grid ir:ir-content-wide ${wide}`} ${height === 'all' || boxHeight !== '' ? '' : 'ir:max-h-ir-scroll '}${own}${BOX}${height === 'rest' ? ` ${REST}` : ''}`;
    const box = `${sized} ${LOOK_CLASSES[look]}`;
    // The fade reaches past the room of the box to its edges.
    this.paint(fade === '' ? box : `${box} ir-fade-${fade} ${look === 'bare' ? BARE_FADE : FADE}`);
    if (fade !== '' && !this.#listening) {
      this.#listening = true;
      this.addEventListener('scroll', this.#atEnd, { passive: true });
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(this.#atEnd).observe(this);
      this.watchChildren(this.#atEnd);
    }
    if (fade !== '') this.#atEnd();
    else this.removeAttribute('data-ir-end');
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
    this.tabIndex = 0;
  }
}

reflect(IrScrollBox);
