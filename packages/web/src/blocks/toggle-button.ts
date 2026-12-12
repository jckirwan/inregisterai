import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';

/**
 * `ir-toggle-button`: a button that stays pressed or not pressed. Props: `pressed`, `density`, `disabled`. Text slots: `label`, `reason`.
 * Event: `change` with `{ value }`, which is true when it is now pressed.
 *
 * It draws a real `<button>` with `aria-pressed`, so a screen reader says which state it is in.
 * Pressed is shown by a tick as well as by colour.
 */
export class IrToggleButton extends IrBlock {
  static readonly observedAttributes = ['label', 'pressed', 'density', 'disabled', 'reason'] as const;

  declare label: string;
  declare pressed: string;
  declare density: string;
  declare disabled: string;
  declare reason: string;

  #button: HTMLButtonElement | undefined;

  protected override update(): void {
    this.paint('inline-block');
    if (this.#button === undefined || this.#button.parentElement !== this) {
      const button = this.inner('button');
      button.type = 'button';
      button.addEventListener('click', () => {
        const next = !this.flag('pressed');
        this.setAttribute('pressed', String(next));
        this.raise('change', { value: next });
      });
      this.#button = button;
    }
    const pressed = this.flag('pressed');
    this.#button.setAttribute('aria-pressed', String(pressed));
    this.#button.className =
      'ir-focus ir-frame-tier ir-type-button inline-flex min-h-ir-tap cursor-pointer items-center justify-center gap-ir-2 rounded-ir-control bg-ir-surface px-ir-4 py-ir-2 text-center text-ir-size-button text-ir-ink aria-pressed:ir-frame-pick aria-pressed:bg-ir-pick-surface';
    const words = document.createElement('span');
    words.textContent = this.getAttribute('label') ?? '';
    this.#button.replaceChildren(...(pressed ? [drawIcon('check')] : []), words);
  }
}

reflect(IrToggleButton);
