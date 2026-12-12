import { IrBlock, reflect } from './base.ts';

/**
 * `ir-field-group`: a set of fields that belong together, with a title. Text slot: `legend`. Slot: `body` (its children).
 *
 * It draws a real `<fieldset>` with a `<legend>`, so a screen reader reads the title before each field in the set.
 */
export class IrFieldGroup extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['legend', 'gap', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare legend: string;

  protected override update(): void {
    this.paint('block min-w-0');
    const set = this.wrap('fieldset');
    set.className = `ir-frame-tier flex min-w-0 flex-col rounded-ir-control ${this.space(['gap']) || 'gap-ir-3'} ${this.space(['padding', 'paddinginline', 'paddingblock']) || 'p-ir-4'}`;
    let legend = set.firstElementChild;
    if (legend === null || legend.localName !== 'legend') {
      legend = document.createElement('legend');
      set.prepend(legend);
    }
    legend.className = 'px-ir-2 font-ir-body text-ir-size-small text-ir-ink';
    legend.textContent = this.getAttribute('legend') ?? '';
  }
}

reflect(IrFieldGroup);
