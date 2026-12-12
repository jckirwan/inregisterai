import { IrBlock, reflect } from './base.ts';
import { Hold } from './hold.ts';
import { drawIcon } from './icons.ts';
import { ROW_LOOK } from './overlay.ts';

/** The look every kind of button shares. Each value is a brand setting. */
export const BUTTON_LOOK =
  'ir-focus ir-frame-button ir-type-button inline-flex cursor-pointer items-center justify-center gap-ir-2 rounded-ir-control bg-ir-button-surface text-center text-ir-size-button text-ir-button-ink';

/**
 * `ir-button`: starts an action when pressed. Props: `density`, `emphasis`, `submits`, `disabled`. Text slots: `label`, `reason`. Event: `press`.
 *
 * With `submits`, it is the button that sends the form it sits in, so pressing Enter in a field of that form works too.
 *
 * While the action it started is still running, further presses are ignored. If the action takes longer than the brand's short
 * wait (`--motion-wait`), the words give way to a spinner. The button keeps its width, its words stay for a screen reader,
 * and it says `aria-busy` and `aria-disabled`. When the action ends, success or failure, it is as it was.
 *
 * Two blocks that open a box, `menu` and `popover`, use a button in two further ways. A button inside a menu is drawn as a
 * row of the list, not as a brand button, and keeps everything else a button does. The button that opens a menu or a popover
 * has `data-ir-opens`, which adds a small arrow after its words and sizes it to its words, and the arrow turns over while the box is open.
 */
export class IrButton extends IrBlock {
  static readonly observedAttributes = ['label', 'density', 'emphasis', 'submits', 'disabled', 'reason'] as const;

  declare label: string;
  declare density: string;
  declare emphasis: string;
  declare disabled: string;
  declare reason: string;
  declare submits: string;

  #button: HTMLButtonElement | undefined;
  #words: HTMLSpanElement | undefined;
  readonly #hold = new Hold(this, () => ({ button: this.#button, hide: this.#words === undefined ? [] : [this.#words] }));

  /** Holds the button until a run ends. A form calls this on its submit button while the form's action runs. */
  hold(run: Promise<unknown>): void {
    this.#hold.start(run);
  }

  /** Whether an action started by this button, or by its form, is still running. */
  get working(): boolean {
    return this.#hold.active;
  }

  protected override update(): void {
    this.paint(this.hasAttribute('data-ir-opens') ? 'inline-block' : 'block');
    if (this.#button === undefined || this.#button.parentElement !== this) {
      const button = this.inner('button');
      button.addEventListener('click', event => {
        // A second press while the action runs does nothing, and sends nothing if the button submits a form.
        if (this.#hold.active) {
          event.preventDefault();
          return;
        }
        const run = this.raiseAndWait('press', {});
        if (run !== undefined) this.#hold.start(run);
      });
      this.#button = button;
    }
    // `size: small` was the old name of the compact density, until the check refuses it (0024).
    const compact = this.scaleStep('density', this.getAttribute('size') === 'small' ? 'compact' : '') === 'compact';
    this.#button.type = this.flag('submits') ? 'submit' : 'button';
    const row = this.closest('[role=menu],[role=tablist]') !== null;
    const opens = this.hasAttribute('data-ir-opens');
    this.#button.className = row ? `${ROW_LOOK} relative` : `${BUTTON_LOOK} relative ${opens ? '' : 'w-full'} ${compact ? 'px-ir-3 py-ir-2' : 'min-h-ir-tap px-ir-4 py-ir-2'} ${this.emphasisClass()}`;
    // The words sit in a span of their own, so the spinner can take their place to the eye while they stay for a screen reader.
    const words = this.#words ?? document.createElement('span');
    words.textContent = this.getAttribute('label') ?? '';
    this.#words = words;
    if (opens) {
      const arrow = drawIcon('down');
      arrow.classList.add('ir-motion-turn');
      this.#button.replaceChildren(words, arrow);
    } else this.#button.replaceChildren(words);
    this.#hold.paint();
  }
}

reflect(IrButton);
