import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';

/**
 * `ir-toggle-button`: a button that stays pressed or not pressed. Props: `pressed`, `density`, `disabled`. Text slots: `label`, `reason`. Slot: `content` (its children). Children: `stable`.
 * Event: `change` with `{ value }`, which is true when it is now pressed.
 *
 * It draws a real `<button>` with `aria-pressed`, so a screen reader says which state it is in.
 * Pressed is shown by a tick as well as by colour.
 */
export class IrToggleButton extends IrBlock {
  static readonly observedAttributes = ['label', 'pressed', 'density', 'disabled', 'reason', 'tap'] as const;

  declare label: string;
  declare pressed: string;
  declare density: string;
  declare disabled: string;
  declare reason: string;

  #button: HTMLButtonElement | undefined;
  /** What the page put inside the block, taken once: more blocks shown after the words. */
  #extras: ChildNode[] | undefined;

  /** What the page put inside the block. A block drawn on a server already holds its button: what is after its words there is the page's. */
  #given(): ChildNode[] {
    const drawn = this.querySelector(':scope > button');
    if (drawn === null) return [...this.childNodes];
    const at = [...drawn.childNodes].findIndex(node => node instanceof Element && node.localName === 'span' && node.getAttribute('data-ir-icon') === null);
    return at < 0 ? [] : [...drawn.childNodes].slice(at + 1);
  }

  protected override update(): void {
    this.paint('inline-block');
    this.#extras ??= this.#given();
    if (this.#button === undefined || this.#button.parentElement !== this) {
      const button = this.inner('button');
      button.type = 'button';
      button.addEventListener('click', () => {
        const next = !this.flag('pressed');
        this.setAttribute('pressed', String(next));
        this.raise('change', { value: next });
      });
      this.#button = button;
      this.guardChildren(() => [this.#button]);
    }
    const pressed = this.flag('pressed');
    this.#button.setAttribute('aria-pressed', String(pressed));
    this.#button.className =
      'ir-focus ir-frame-tier ir-type-button inline-flex min-h-ir-tap cursor-pointer items-center justify-center gap-ir-2 rounded-ir-control bg-ir-surface px-ir-4 py-ir-2 text-center text-ir-size-button text-ir-ink aria-pressed:ir-frame-pick aria-pressed:bg-ir-pick-surface';
    const words = document.createElement('span');
    words.textContent = this.getAttribute('label') ?? '';
    this.#button.replaceChildren(...(pressed ? [drawIcon('check')] : []), words, ...this.#extras);
  }
}

reflect(IrToggleButton);
