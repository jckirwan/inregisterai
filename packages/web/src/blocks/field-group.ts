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

  static readonly observedAttributes = ['legend', 'look', 'gap', 'padding', 'paddinginline', 'paddingblock', 'field', 'required', 'labelsize', 'labelweight', 'labeltone', 'invalid', 'disabled', 'reason'] as const;

  declare legend: string;

  // Off, every control in the set is off, and each is tied to the set's one reason.
  protected override readonly holdsAll = true;
  #joining: MutationObserver | undefined;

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
    // The title's size, weight and tone for this one use (0206), each a step, in place of small and the look's colour.
    const [size, weight, tone] = [this.scaleStep('labelsize', ''), this.scaleStep('labelweight', ''), this.scaleStep('labeltone', '')];
    const colour = tone !== '' ? `ir-tone-${tone}` : bare ? 'ir:text-ir-muted' : 'ir:text-ir-ink';
    legend.className = `${bare ? 'ir:p-0 ir:pb-ir-1' : 'ir:px-ir-2'} ${colour} ir:font-ir-body ${size === '' ? 'ir:text-ir-size-small' : `ir-size-${size}`} ${weight === '' ? '' : `ir-weight-${weight}`}`.trimEnd();
    const words = this.getAttribute('legend') ?? '';
    const required = this.flag('required');
    // The words and the mark are made anew, and what is there stays only when it is just those: a server may have put more in (0170).
    const title = document.createElement('legend');
    title.textContent = words;
    markRequired(title, required);
    this.fillWith(legend, [...title.childNodes]);
    // One choice of a required set of radios must be made, which the browser holds them to (0172).
    for (const radio of set.querySelectorAll<HTMLInputElement>('input[type="radio"]')) radio.required = required || radio.closest('[required="true"]:not(ir-field-group)') !== null;
    wireControl(set, this.getAttribute('field') ?? '');
    // A control that joins a set that is off is off too. Watched only while it is off.
    // A server has nothing to watch for.
    if (this.flag('disabled') && typeof MutationObserver === 'function') {
      this.#joining ??= new MutationObserver(() => this.redraw());
      this.#joining.observe(set, { subtree: true, childList: true });
    } else this.#joining?.disconnect();
    this.#atLeastOne(set, required ? (this.getAttribute('invalid') ?? '') : '');
  }

  #words = '';
  #watching = false;

  /**
   * One box of a required set must be ticked: the first one holds the set's `invalid` words for the browser while none is, so
   * the form is not sent. A set with no such words is watched by nothing.
   */
  #atLeastOne(set: HTMLElement, words: string): void {
    this.#words = words;
    if (words === '' && !this.#watching) return;
    if (!this.#watching && typeof MutationObserver === 'function') {
      this.#watching = true;
      const later = (): void => void setTimeout(() => this.#judge(set));
      set.addEventListener('change', () => this.#judge(set));
      // A box the page ticks raises no change, and a reset puts each back after its own event.
      if (typeof MutationObserver !== 'undefined') new MutationObserver(later).observe(set, { subtree: true, childList: true, attributes: true, attributeFilter: ['checked'] });
      set.closest('form')?.addEventListener('reset', later);
    }
    this.#judge(set);
  }

  #judge(set: HTMLElement): void {
    const boxes = [...set.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    const none = !boxes.some(box => box.checked);
    boxes.forEach((box, at) => box.setCustomValidity(at === 0 && none ? this.#words : ''));
  }
}

reflect(IrFieldGroup);
