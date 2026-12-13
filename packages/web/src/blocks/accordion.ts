import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { blockTag } from './register.ts';

/**
 * `ir-accordion`: a stack of disclosures where one is open at a time. Prop: `many`. Slot: `items` (its children, `disclosure` blocks). Children: `free`.
 *
 * It gives every disclosure inside it the same `group`, which is the browser's own `name` for a `<details>`.
 * The browser then closes the open one when another opens, with no script. With `many`, no group is given and
 * any number can be open at once. It draws nothing of its own, so a screen reader meets only the disclosures.
 */
export class IrAccordion extends IrBlock {
  static readonly observedAttributes = ['many'] as const;

  declare many: string;

  #group = '';

  /** Gives each disclosure its group, and takes it away with `many`. Safe to repeat. */
  #group_(): void {
    for (const item of this.querySelectorAll(`:scope > ${blockTag('disclosure')}`)) {
      if (this.flag('many')) item.removeAttribute('group');
      else if (item.getAttribute('group') !== this.#group) item.setAttribute('group', this.#group);
    }
  }

  protected override update(): void {
    this.paint('ir:flex ir:min-w-0 ir:flex-col');
    if (this.#group === '') this.#group = nextId('ir-accordion');
    this.#group_();
    // A disclosure the page adds later joins the group too.
    this.watchChildren(() => this.#group_());
  }
}

reflect(IrAccordion);
