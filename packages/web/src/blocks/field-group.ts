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
    this.paint('ir:block ir:min-w-0');
    const set = this.wrap('fieldset');
    set.className = `ir:ir-frame-tier ir:flex ir:min-w-0 ir:flex-col ir:rounded-ir-control ${this.space(['gap']) || 'ir:gap-ir-3'} ${this.space(['padding', 'paddinginline', 'paddingblock']) || 'ir:p-ir-4'}`;
    let legend = set.firstElementChild;
    if (legend === null || legend.localName !== 'legend') {
      legend = document.createElement('legend');
      set.prepend(legend);
    }
    legend.className = 'ir:px-ir-2 ir:font-ir-body ir:text-ir-size-small ir:text-ir-ink';
    legend.textContent = this.getAttribute('legend') ?? '';
  }
}

reflect(IrFieldGroup);
