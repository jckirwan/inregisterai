import { reflect } from './base.ts';
import { IrTick } from './tick.ts';

/**
 * `ir-checkbox`: one yes or no. Props: `name`, `value`, `checked`, `mixed`, `required`, `field`, `labelunseen`. Text slot: `label` (required).
 * Event: `change` with `{ value }`, which is true when it is now ticked.
 *
 * `mixed` shows the in-between state, such as a "select all" box when only some of the boxes it stands for are ticked.
 * It sets the real input's own `indeterminate` property, so a screen reader says "mixed" with no extra markup.
 * Like `checked`, it says how the box starts. The first press settles it, and the browser takes the in-between state away.
 */
export class IrCheckbox extends IrTick {
  static readonly observedAttributes = ['label', 'spokenlabel', 'description', 'readonly', 'name', 'value', 'checked', 'mixed', 'required', 'field', 'disabled', 'reason', 'tap', 'controlsize', 'size', 'weight', 'leading', 'tracking', 'gap', 'drawn', 'labelunseen', 'controlplace', 'icon', 'tone', 'look', 'padding', 'chosenfill', 'markicon', 'mixedmark', 'byenter', 'iconsize', 'wordstone', 'chosentone', 'chosenlook', 'chosenwash'] as const;

  declare label: string;
  declare name: string;
  declare value: string;
  declare checked: string;
  declare mixed: string;
  declare required: string;
  declare field: string;

  protected override readonly type = 'checkbox';

  #applied: string | null = null;
  #on: HTMLInputElement | undefined;

  /** The setting that says whether it is on, and the way the page drawer shows it again after a save that did not work (0093). */
  readonly turns = 'checked';

  putBack(on: unknown): void {
    this.show(String(on) === 'true');
    if (this.#on !== undefined) this.#on.indeterminate = this.#applied === 'true';
  }

  protected override read(input: HTMLInputElement): unknown {
    return input.checked;
  }

  protected override dress(input: HTMLInputElement): void {
    // What a person chose is kept. The setting is handed over again only when it changes, or for a new input.
    const mixed = this.getAttribute('mixed');
    if (mixed === this.#applied && input === this.#on) return;
    this.#applied = mixed;
    this.#on = input;
    input.indeterminate = mixed === 'true';
  }
}

reflect(IrCheckbox);
