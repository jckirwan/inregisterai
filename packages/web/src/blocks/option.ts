import { IrBlock, reflect } from './base.ts';
import { OPTION_CHANGED } from './options.ts';

/**
 * `ir-option`: one choice inside a select or a list of suggestions. Prop: `value`. Text slot: `label`.
 *
 * It draws nothing itself. The block that holds it reads its value and its words and makes the real `<option>`.
 * This is how the words of a choice arrive through a text slot like every other word.
 */
export class IrOption extends IrBlock {
  static readonly observedAttributes = ['label', 'value'] as const;

  declare label: string;
  declare value: string;

  protected override update(): void {
    this.hidden = true;
    this.raise(OPTION_CHANGED, {});
  }
}

reflect(IrOption);
