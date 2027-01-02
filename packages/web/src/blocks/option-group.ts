import { IrBlock, reflect } from './base.ts';
import { OPTION_CHANGED } from './options.ts';

const DIRECTIONS = ['column', 'row'] as const;

/** Column stands the options one under another. Row puts them side by side, wrapping when there is no room. */
const DIRECTION_CLASSES: Readonly<Record<(typeof DIRECTIONS)[number], string>> = {
  column: 'ir:flex-col',
  row: 'ir:flex-row ir:flex-wrap ir:items-center',
};

/**
 * `ir-option-group`: a named group of options a listbox, a menu or a pick-one behaviour can sit on. Props: `direction`
 * (`column` or `row`), `gap` (a step of the space scale) and `ruleabove` (a line over the group). Text slot: `label`. Slot: `options` (its children).
 *
 * Its control is the block itself (0053). It never moves or wraps its children, so a behaviour finds the options right under the
 * element it sets the role on. It is a `group` until told otherwise: it sets that role only when the element has none, so a role a
 * behaviour writes (`listbox`, `menu`, `radiogroup`) is never taken back. Its name is `aria-label`, from `label`. It holds no choice
 * and moves no focus: that is the pick-one and roving-focus behaviours. With no label it marks itself missing and lays out what it holds.
 */
export class IrOptionGroup extends IrBlock {
  static readonly observedAttributes = ['direction', 'gap', 'ruleabove', 'label'] as const;

  declare direction: string;
  declare gap: string;
  declare label: string;

  protected override update(): void {
    const direction = this.choice('direction', DIRECTIONS, 'column');
    this.paint(`ir:flex ir:min-w-0 ${DIRECTION_CLASSES[direction]} ir-gap-${this.scaleStep('gap', '2')} ${this.flag('ruleabove') ? 'ir:border-t-(length:--rule-width) ir:border-solid ir:border-ir-line ir:pt-ir-1' : ''}`);
    if (!this.hasAttribute('role')) this.setAttribute('role', 'group');
    const label = this.getAttribute('label') ?? '';
    this.pass(this, 'aria-label', label);
    if (label === '') this.dataset.irMissing = 'label';
    else delete this.dataset.irMissing;
    // A select that holds the group draws it again with its new name.
    if (this.parentElement?.localName === 'ir-select') this.raise(OPTION_CHANGED, {});
  }
}

reflect(IrOptionGroup);
