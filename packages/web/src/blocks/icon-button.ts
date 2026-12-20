import { IrBlock, reflect } from './base.ts';
import { BUTTON_LOOK } from './button.ts';
import { Hold } from './hold.ts';
import { drawIcon, stepIcon } from './icons.ts';

const SIZES = ['regular', 'small'] as const;

const MOVES = ['up', 'down'] as const;

const SIZE_CLASSES: Readonly<Record<(typeof SIZES)[number], string>> = {
  regular: 'ir:min-h-ir-tap ir:min-w-ir-tap ir:p-ir-2',
  small: 'ir:p-ir-2',
};

/**
 * `ir-icon-button`: a button that shows only an icon. Props: `icon`, `move`, `iconsize`, `tone`, `density`, `emphasis`, `disabled`. Text slots: `label` (required), `reason`. Event: `press`.
 *
 * `move` (`up` or `down`) draws the product's own symbol for moving an item one place, from the brand's set, so a block that
 * moves items types no icon name. The brand's set has one arrow, pointing down; `up` turns it over. Give `icon` or `move`, not both.
 *
 * `tone` and `iconsize` are steps of the tone and icon scales: the colour of the symbol, such as the muted tone of a quiet toolbar button, and its size. A tone is held readable on the page's surfaces, so a filled button keeps its own colour.
 *
 * The label is what a screen reader says. With no label the button is not drawn at all,
 * so there is never a button nobody can name.
 *
 * It works like a `button` while its action runs: presses are ignored, and after the brand's short wait a spinner takes the icon's place,
 * with `aria-busy` and `aria-disabled` set. The button keeps its size, and its name stays for a screen reader.
 */
export class IrIconButton extends IrBlock {
  static readonly observedAttributes = ['label', 'icon', 'move', 'iconsize', 'tone', 'density', 'emphasis', 'disabled', 'reason', 'tap'] as const;

  declare label: string;
  declare icon: string;
  declare move: string;
  declare iconsize: string;
  declare tone: string;
  declare density: string;
  declare emphasis: string;
  declare disabled: string;
  declare reason: string;

  #button: HTMLButtonElement | undefined;
  #icon: Element | undefined;
  readonly #hold = new Hold(this, () => ({ button: this.#button, hide: this.#icon === undefined ? [] : [this.#icon] }));

  /** Holds the button until a run ends. */
  hold(run: Promise<unknown>): void {
    this.#hold.start(run);
  }

  /** Whether an action started by this button is still running. */
  get working(): boolean {
    return this.#hold.active;
  }

  protected override update(): void {
    // A move button that `reorder` makes inert at an end of its list stays in its place, unseen, so nothing beside it shifts.
    this.paint(MOVES.some(one => one === this.getAttribute('move')) ? 'ir:inline-block ir:[&[inert]]:invisible' : 'ir:inline-block');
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
      button.addEventListener('click', event => {
        // A second press while the action runs does nothing.
        if (this.#hold.active) {
          event.preventDefault();
          return;
        }
        const run = this.raiseAndWait('press', {});
        if (run !== undefined) this.#hold.start(run);
      });
      this.#button = button;
    }
    this.#button.className = `${BUTTON_LOOK} ir:relative ${this.scaleStep('density', this.getAttribute('size') === 'small' ? 'compact' : '') === 'compact' ? 'ir:px-ir-3 ir:py-ir-2' : 'ir:min-h-ir-tap ir:px-ir-4 ir:py-ir-2'} ${this.emphasisClass()} ${this.looks(['tone'])}`;
    this.#button.setAttribute('aria-label', label);
    const move = MOVES.find(one => one === this.getAttribute('move'));
    const icon = stepIcon(drawIcon(move === undefined ? this.getAttribute('icon') || 'plus' : 'down'), this.scaleStep('iconsize', ''), '');
    if (move === 'up') icon.classList.add('ir:rotate-180');
    this.#icon = icon;
    this.#button.replaceChildren(icon);
    this.#hold.paint();
  }
}

reflect(IrIconButton);
