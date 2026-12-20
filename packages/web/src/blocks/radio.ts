import { reflect } from './base.ts';
import { IrTick } from './tick.ts';

/**
 * `ir-radio`: one choice out of a few. Props: `name`, `value`, `checked`, `field`. Text slot: `label` (required).
 * Event: `change` with `{ value }`, the value of the radio now chosen.
 *
 * Radios with the same `name` work as a set: the browser lets one be chosen, and the arrow keys move between them.
 */
export class IrRadio extends IrTick {
  static readonly observedAttributes = ['label', 'name', 'value', 'checked', 'field', 'disabled', 'reason', 'tap', 'size', 'weight', 'leading', 'tracking', 'gap', 'drawn'] as const;

  declare label: string;
  declare name: string;
  declare value: string;
  declare checked: string;
  declare field: string;

  protected override readonly type = 'radio';
  protected override readonly look = 'ir:ir-focus ir:size-ir-radio ir:shrink-0 ir:cursor-pointer ir:accent-ir-action';

  protected override read(input: HTMLInputElement): unknown {
    return input.value;
  }
}

reflect(IrRadio);
