import { IrBlock, reflect } from './base.ts';
import { OPTION_CHANGED, nativeOptions, suggestionsId } from './options.ts';

/**
 * `ir-suggestions`: a list of suggestions a text-field can offer as you type. Prop: `name`. Slot: `options` (`option` blocks).
 *
 * It draws a real `<datalist>`. A `text-field` whose `suggestions` setting is the same name offers them.
 * The browser shows the list in its own way.
 */
export class IrSuggestions extends IrBlock {
  static readonly observedAttributes = ['name'] as const;

  declare name: string;

  #list: HTMLDataListElement | undefined;

  protected override update(): void {
    this.paint('ir:hidden');
    if (this.#list === undefined || this.#list.parentElement !== this) {
      // One drawn on a server holds its list already (issue 421).
      const list = this.querySelector<HTMLDataListElement>(':scope > datalist') ?? document.createElement('datalist');
      this.prepend(list);
      this.addEventListener(OPTION_CHANGED, event => {
        event.stopPropagation();
        this.update();
      });
      this.#list = list;
    }
    this.pass(this.#list, 'id', suggestionsId(this.getAttribute('name')));
    // A choice a `when` or a list adds or takes away is followed too.
    this.watchChildren(() => this.update());
    this.#list.replaceChildren(...nativeOptions(this));
  }
}

reflect(IrSuggestions);
