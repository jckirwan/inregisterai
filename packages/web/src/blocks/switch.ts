import { reflect } from './base.ts';
import { IrTick } from './tick.ts';

/**
 * `ir-switch`: something that is on or off, and takes effect at once. Props: `name`, `checked`, `field`. Text slot: `label` (required).
 * Event: `change` with `{ value }`, which is true when it is now on.
 *
 * It is a real checkbox with the role of a switch, so a screen reader says on or off. On is shown by where the knob sits as well as by colour.
 * Space flips it, as on any checkbox, and Enter flips it too, which the switch pattern allows and people used to a switch button expect.
 */
export class IrSwitch extends IrTick {
  static readonly observedAttributes = ['label', 'name', 'checked', 'field', 'disabled', 'reason', 'tap', 'size', 'weight', 'leading', 'gap', 'track'] as const;

  declare label: string;
  declare name: string;
  declare checked: string;
  declare field: string;

  protected override readonly type = 'checkbox';
  protected override readonly look = 'ir:ir-focus ir:ir-switch';

  readonly #keyed = new WeakSet<HTMLInputElement>();

  protected override read(input: HTMLInputElement): unknown {
    return input.checked;
  }

  protected override dress(input: HTMLInputElement): void {
    input.setAttribute('role', 'switch');
    if (this.#keyed.has(input)) return;
    this.#keyed.add(input);
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.defaultPrevented) return;
      // Not a form's implicit submit: Enter here is the switch's own key.
      event.preventDefault();
      input.click();
    });
  }
}

reflect(IrSwitch);
