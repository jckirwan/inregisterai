import { IrBlock, reflect } from './base.ts';

/** The look of the box. Every value is a brand setting. */
const BOX = 'ir:ir-focus ir:ir-frame-rule ir:block ir:max-h-ir-scroll ir:min-w-0 ir:overflow-auto ir:rounded-ir-card ir:p-ir-3 ir:[scrollbar-color:var(--color-muted)_transparent] ir:[scrollbar-width:thin]';

/**
 * The fade above the end: a strip that stays at the bottom of the box as it scrolls, from the colour of the surface the box sits on
 * (`--ir-fade`, set by `ir-fade-<step>` from the brand) to clear. It takes no room of its own: it lies over the last of what is
 * in view. It is gone once the box is scrolled to its end, so the last words are never covered.
 */
const FADE =
  "ir:after:pointer-events-none ir:after:sticky ir:after:bottom-0 ir:after:-mx-ir-3 ir:after:-mt-ir-5 ir:after:block ir:after:h-ir-5 ir:after:bg-linear-to-t ir:after:from-(--ir-fade) ir:after:to-transparent ir:after:content-[''] ir:data-ir-end:after:invisible";

/**
 * `ir-scroll-box`: an area that scrolls inside itself. Prop: `fade` (a step of the surface scale: the surface the box sits on, for a
 * fade above its end). Text slot: `label` (required). Slot: `body` (its children).
 *
 * A box that scrolls must be reachable from the keyboard, and something that can be reached must have a name.
 * So the label is required, and it is what a screen reader calls the area. How tall the box may grow is a setting.
 *
 * With `fade`, the words fade out above the end of the box, to show there is more, in the colour of the surface named. The fade
 * goes once the box is scrolled to its end, and is not drawn when everything fits.
 */
export class IrScrollBox extends IrBlock {
  static readonly observedAttributes = ['fade', 'label'] as const;

  declare fade: string;
  declare label: string;

  #listening = false;

  /** Marks the box `data-ir-end` when there is nothing more to scroll to, so the fade goes. */
  readonly #atEnd = (): void => {
    const end = this.scrollHeight - this.clientHeight - this.scrollTop <= 1;
    this.toggleAttribute('data-ir-end', end);
  };

  protected override update(): void {
    const fade = this.scaleStep('fade', '');
    this.paint(fade === '' ? BOX : `${BOX} ir-fade-${fade} ${FADE}`);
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
    this.setAttribute('role', 'region');
    this.setAttribute('aria-label', label);
    this.tabIndex = 0;
  }
}

reflect(IrScrollBox);
