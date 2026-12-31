import { IrBlock, reflect } from './base.ts';
import { markRequired, wireControl } from './field.ts';

const LOOKS = ['framed', 'bare'] as const;

/**
 * `ir-field-group`: a set of fields that belong together, with a title. Text slot: `legend`. Slot: `body` (its children).
 *
 * It draws a real `<fieldset>` with a `<legend>`, so a screen reader reads the title before each field in the set.
 * With `field` it is named on the page: a `field-hint` or `field-error` for that name is the whole set's, and an error
 * marks every field in it as not valid. With `required` its title takes the brand's required mark, and its radios are required.
 * With `look: bare` (issue 357) there is no frame and no room round the set, and the title is small and muted, the first space step over its fields.
 */
export class IrFieldGroup extends IrBlock {
  protected override readonly handsOn = true;
  // Its error is found by the set's id, which is on the page only (issue 184), and a server's HTML may have been cleaned of it.
  protected override readonly drawsOnConnect = true;

  static readonly observedAttributes = ['legend', 'look', 'gap', 'padding', 'paddinginline', 'paddingblock', 'field', 'required'] as const;

  declare legend: string;

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const set = this.wrap('fieldset');
    const bare = this.choice('look', LOOKS, 'framed') === 'bare';
    const frame = bare ? 'ir:m-0 ir:border-0' : 'ir:ir-frame-tier ir:rounded-ir-control';
    set.className = `${frame} ir:flex ir:min-w-0 ir:flex-col ${this.space(['gap']) || 'ir:gap-ir-3'} ${this.space(['padding', 'paddinginline', 'paddingblock']) || (bare ? 'ir:p-0' : 'ir:p-ir-4')}`;
    let legend = set.firstElementChild;
    if (legend === null || legend.localName !== 'legend') {
      legend = document.createElement('legend');
      set.prepend(legend);
    }
    // A legend is not one of the set's flex items, so the gap does not reach it: the bare title keeps its own room under it.
    legend.className = `${bare ? 'ir:p-0 ir:pb-ir-1 ir:text-ir-muted' : 'ir:px-ir-2 ir:text-ir-ink'} ir:font-ir-body ir:text-ir-size-small`;
    const words = this.getAttribute('legend') ?? '';
    const required = this.flag('required');
    // The mark is its own element after the words, so a title that has both already is left as it is.
    if (legend.firstChild?.nodeType !== 3 || legend.firstChild.nodeValue !== words || legend.childNodes.length > (required ? 2 : 1)) legend.textContent = words;
    markRequired(legend as HTMLElement, required);
    // One choice of a required set of radios must be made, which the browser holds them to (0172).
    for (const radio of set.querySelectorAll<HTMLInputElement>('input[type="radio"]')) radio.required = required || radio.closest('[required="true"]:not(ir-field-group)') !== null;
    wireControl(set, this.getAttribute('field') ?? '');
  }
}

reflect(IrFieldGroup);
