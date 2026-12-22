import { IrBlock, reflect } from './base.ts';

const LOOKS = ['framed', 'plain'] as const;

/**
 * `ir-field-group`: a set of fields that belong together, with a title. Text slot: `legend`. Slot: `body` (its children).
 *
 * It draws a real `<fieldset>` with a `<legend>`, so a screen reader reads the title before each field in the set.
 * With `look: plain` (issue 357) there is no frame and no room round the set, and the title is small and muted, the first space step over its fields.
 */
export class IrFieldGroup extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['legend', 'look', 'gap', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare legend: string;

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const set = this.wrap('fieldset');
    const plain = this.choice('look', LOOKS, 'framed') === 'plain';
    const frame = plain ? 'ir:m-0 ir:border-0' : 'ir:ir-frame-tier ir:rounded-ir-control';
    set.className = `${frame} ir:flex ir:min-w-0 ir:flex-col ${this.space(['gap']) || 'ir:gap-ir-3'} ${this.space(['padding', 'paddinginline', 'paddingblock']) || (plain ? 'ir:p-0' : 'ir:p-ir-4')}`;
    let legend = set.firstElementChild;
    if (legend === null || legend.localName !== 'legend') {
      legend = document.createElement('legend');
      set.prepend(legend);
    }
    // A legend is not one of the set's flex items, so the gap does not reach it: the plain title keeps its own room under it.
    legend.className = `${plain ? 'ir:p-0 ir:pb-ir-1 ir:text-ir-muted' : 'ir:px-ir-2 ir:text-ir-ink'} ir:font-ir-body ir:text-ir-size-small`;
    legend.textContent = this.getAttribute('legend') ?? '';
  }
}

reflect(IrFieldGroup);
