import { IrBlock, reflect } from './base.ts';
import { BUTTON_LOOK } from './button.ts';
import { drawIcon } from './icons.ts';

/**
 * `ir-close-button`: closes the dialog or panel it sits in. Text slot: `label` (required). Event: `press`.
 *
 * The label is what a screen reader says. With no label the button is not drawn at all.
 * Inside a real `<dialog>` it closes that dialog itself. Anywhere else, the page ties `press` to a named action.
 */
export class IrCloseButton extends IrBlock {
  static readonly observedAttributes = ['label', 'tap'] as const;

  declare label: string;

  #button: HTMLButtonElement | undefined;

  protected override update(): void {
    this.paint('ir:inline-block');
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.replaceChildren();
      this.#button = undefined;
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    if (this.#button === undefined || this.#button.parentElement !== this) {
      const button = this.inner('button');
      button.type = 'button';
      button.className = `${BUTTON_LOOK} ir:min-h-ir-tap ir:min-w-ir-tap ir:p-ir-2`;
      button.append(drawIcon('close'));
      button.addEventListener('click', () => {
        this.raise('press', {});
        this.closest('dialog')?.close();
      });
      this.#button = button;
    }
    this.#button.setAttribute('aria-label', label);
  }
}

reflect(IrCloseButton);
