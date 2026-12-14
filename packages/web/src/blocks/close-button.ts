import { IrBlock, reflect } from './base.ts';
import { BUTTON_LOOK } from './button.ts';
import { drawIcon, stepIcon } from './icons.ts';

/** A close button drawn as its symbol alone: no fill and no edge, the symbol in the text colour unless a tone is given. */
const BARE = 'ir:ir-focus ir:ir-motion-colour ir:inline-flex ir:cursor-pointer ir:items-center ir:justify-center ir:rounded-ir-control ir:bg-transparent ir:text-ir-ink ir:hover:bg-[color-mix(in_oklab,currentColor_12%,transparent)]';

/**
 * `ir-close-button`: closes the dialog or panel it sits in. Props: `emphasis`, `icontone`, `iconsize`, `tap`. Text slot:
 * `label` (required). Event: `press`.
 *
 * The label is what a screen reader says. With no label the button is not drawn at all.
 * Inside a real `<dialog>` it closes that dialog itself. Anywhere else, the page ties `press` to a named action.
 *
 * With no emphasis it is drawn like the brand's main button. With an emphasis it takes that step's fill, words and edge.
 * With the text emphasis it is the bare symbol: no fill and no edge, drawn in the text colour on whatever surface it sits on,
 * or in a step of the tone scale with `icontone`. Every tone is held readable on every surface, so the symbol is seen.
 * It stays at least the tap size each way, so the bare symbol is as easy to press as the button.
 */
export class IrCloseButton extends IrBlock {
  static readonly observedAttributes = ['label', 'emphasis', 'icontone', 'iconsize', 'tap'] as const;

  declare label: string;
  declare emphasis: string;
  declare icontone: string;
  declare iconsize: string;

  #button: HTMLButtonElement | undefined;

  protected override update(): void {
    this.paint('ir:inline-block');
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    // The button is made once, with its listener, and kept: a redraw puts the same one back (0053).
    if (this.#button !== undefined && this.#button.parentElement !== this) this.inner('button');
    if (this.#button === undefined) {
      const button = this.inner('button');
      button.type = 'button';
      button.addEventListener('click', () => {
        this.raise('press', {});
        this.closest('dialog')?.close();
      });
      this.#button = button;
    }
    const emphasis = this.scaleStep('emphasis', '');
    const bare = emphasis === 'text';
    this.#button.className = `${bare ? BARE : `${BUTTON_LOOK} ${this.emphasisClass()}`} ir:min-h-ir-tap ir:min-w-ir-tap ir:p-ir-2`.replace(/\s+/g, ' ').trim();
    // A tone is held readable on the brand's surfaces, so it is drawn only where the button has no fill of its own.
    const tone = ['secondary', 'quiet', 'text'].includes(emphasis) ? this.scaleStep('icontone', '') : '';
    this.#button.replaceChildren(stepIcon(drawIcon('close'), this.scaleStep('iconsize', ''), tone));
    this.#button.setAttribute('aria-label', label);
  }
}

reflect(IrCloseButton);
