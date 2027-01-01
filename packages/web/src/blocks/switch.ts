import { reflect } from './base.ts';
import { IrTick } from './tick.ts';

/**
 * `ir-switch`: something that is on or off, and takes effect at once. Props: `name`, `checked`, `field`, `labelunseen`. Text slot: `label` (required).
 * Event: `change` with `{ value }`, which is true when it is now on.
 *
 * It is a real checkbox with the role of a switch, so a screen reader says on or off. On is shown by where the knob sits as well as by colour.
 * Space flips it, as on any checkbox, and Enter flips it too, which the switch pattern allows and people used to a switch button expect.
 * Unless `byenter` says sends, Enter never submits a form from a switch (a switch drawn as a button does not either), and a held or composing Enter does nothing.
 */
export class IrSwitch extends IrTick {
  static readonly observedAttributes = ['label', 'spokenlabel', 'description', 'value', 'waiting', 'readonly', 'name', 'checked', 'field', 'disabled', 'reason', 'tap', 'controlsize', 'size', 'weight', 'leading', 'tracking', 'gap', 'track', 'labelunseen', 'controlplace', 'icon', 'tone', 'required', 'checkedwords', 'uncheckedwords', 'knobicon', 'knob', 'byenter'] as const;

  declare label: string;
  declare name: string;
  declare checked: string;
  declare field: string;

  protected override readonly type = 'checkbox';
  protected override readonly drawnAs = 'ir:ir-focus ir:ir-switch';

  readonly #keyed = new WeakSet<HTMLInputElement>();

  /** The setting that says whether it is on, and the way the page drawer shows it again after a save that did not work (0093). */
  readonly turns = 'checked';

  putBack(on: unknown): void {
    this.show(String(on) === 'true');
  }

  protected override read(input: HTMLInputElement): unknown {
    return input.checked;
  }

  protected override dress(input: HTMLInputElement): void {
    input.setAttribute('role', 'switch');
    // Waiting on something outside (0173): busy, its knob turns, and a press does nothing.
    const waiting = this.flag('waiting');
    for (const name of ['aria-busy', 'aria-disabled']) {
      if (waiting) input.setAttribute(name, 'true');
      else if (name === 'aria-busy' || !this.flag('disabled')) input.removeAttribute(name);
    }
    if (this.#keyed.has(input)) return;
    this.#keyed.add(input);
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.defaultPrevented) return;
      // With `byenter` sends, Enter is left to the browser, which sends the form and leaves the switch as it is.
      if (this.getAttribute('byenter') === 'sends') return;
      // Not a form's implicit submit: Enter here is the switch's own key, as on a switch drawn as a button.
      event.preventDefault();
      // A held key repeats, and an Enter that picks a composed character is not a press: neither flips it.
      if (event.repeat || event.isComposing) return;
      input.click();
    });
  }
}

reflect(IrSwitch);
