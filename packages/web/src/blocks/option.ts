import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { OPTION_CHANGED } from './options.ts';

/** The marks a behaviour that lists the choice writes on it (0053, answer 2: the atom is told what it is, never guesses). */
const TOLD = ['data-ir-listed-by', 'data-ir-typed', 'data-ir-chosen'] as const;

/**
 * `ir-option`: one choice inside a select, a list of suggestions or a combobox. Prop: `value`. Text slot: `label`.
 *
 * Inside a select or a list of suggestions it is not shown. The block that holds it reads its value and its words and makes
 * the real `<option>`. This is how the words of a choice arrive through a text slot like every other word.
 *
 * A behaviour that lists it as a row it can see, such as `filter` in the combobox (0053), tells it so with marks: with
 * `data-ir-listed-by` the behaviour owns `hidden`, so the option leaves it alone (one owner, 0055); `data-ir-typed` names the
 * words typed so far, which it draws heavier where its own words contain them, keeping the words a screen reader says the same;
 * and `data-ir-chosen` draws the brand's tick after its words, hidden from a screen reader. Its look as a row comes from the
 * atom that holds it, as the `options` look of a stack.
 */
export class IrOption extends IrBlock {
  static readonly observedAttributes = ['label', 'value'] as const;

  declare label: string;
  declare value: string;

  #told: MutationObserver | undefined;

  protected override update(): void {
    this.#draw();
    this.raise(OPTION_CHANGED, {});
    if (this.#told === undefined && typeof MutationObserver !== 'undefined') {
      this.#told = new MutationObserver(() => this.#draw());
      this.#told.observe(this, { attributes: true, attributeFilter: [...TOLD] });
    }
  }

  #words: HTMLSpanElement | undefined;
  #tick: HTMLElement | undefined;
  /** What the words were last drawn from, so a mark that changes nothing draws nothing. */
  #drawn = '';

  /** Its words, with the typed part heavier, and a tick when it is the chosen one. Hidden unless a behaviour lists it. */
  #draw(): void {
    const listed = this.hasAttribute('data-ir-listed-by');
    if (!listed && !this.hidden) this.hidden = true;
    const label = this.getAttribute('label') ?? '';
    const typed = listed ? (this.getAttribute('data-ir-typed') ?? '') : '';
    // The words are made once and kept; only what is inside them changes (0053, answer 1).
    if (this.#words === undefined) {
      // One drawn on a server holds its words, and its tick, already (issue 421).
      this.#words = this.querySelector<HTMLSpanElement>(':scope > span:not([data-ir-icon])') ?? document.createElement('span');
      this.#words.className = 'ir:min-w-0 ir:flex-1';
      this.#tick = this.querySelector<HTMLElement>(':scope > [data-ir-icon]') ?? undefined;
    }
    const words = this.#words;
    if (words.parentElement !== this) this.prepend(words);
    const key = JSON.stringify([label, typed]);
    if (key !== this.#drawn) {
      this.#drawn = key;
      const at = typed === '' ? -1 : label.toLowerCase().indexOf(typed.toLowerCase());
      if (at < 0) words.textContent = label;
      else {
        const hit = document.createElement('span');
        hit.className = 'ir:font-semibold';
        hit.textContent = label.slice(at, at + typed.length);
        words.replaceChildren(...[label.slice(0, at), hit, label.slice(at + typed.length)].filter(piece => piece !== ''));
      }
    }
    const chosen = listed && this.hasAttribute('data-ir-chosen');
    if (chosen && this.#tick === undefined) this.#tick = drawIcon('check');
    if (chosen && this.#tick !== undefined && this.#tick.parentElement !== this) this.append(this.#tick);
    if (!chosen) this.#tick?.remove();
  }
}

reflect(IrOption);
