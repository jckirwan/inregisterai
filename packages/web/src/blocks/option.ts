import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { OPTION_CHANGED } from './options.ts';

/** The marks a behaviour that lists the choice writes on it (0053, answer 2: the atom is told what it is, never guesses). */
const TOLD = ['data-ir-listed-by', 'data-ir-typed', 'data-ir-chosen', 'data-ir-picked'] as const;

/**
 * `ir-option`: one choice inside a select, a list of suggestions, a listbox or a combobox. Props: `value`, `icon`, `size`,
 * `disabled`. Text slots: `label`, `description`, `reason`.
 *
 * Inside a select or a list of suggestions it is not shown. The block that holds it reads its value and its words and makes
 * the real `<option>`. This is how the words of a choice arrive through a text slot like every other word.
 *
 * A behaviour that lists it as a row it can see, such as `filter` in the combobox (0053), tells it so with marks: with
 * `data-ir-listed-by` the behaviour owns `hidden`, so the option leaves it alone (one owner, 0055); `data-ir-typed` names the
 * words typed so far, which it draws heavier where its own words contain them, keeping the words a screen reader says the same;
 * and `data-ir-chosen`, or `data-ir-picked` where several may be chosen, draws the brand's tick after its words, hidden from a
 * screen reader. Its look as a row comes from the atom that holds it, as the `options` look of a stack.
 *
 * A row may draw an icon before its words and a second line under them, and take a step of the size scale. A disabled one is
 * still reached and read, cannot be chosen, and always shows its `reason` in the row.
 */
export class IrOption extends IrBlock {
  static readonly observedAttributes = ['label', 'value', 'icon', 'size', 'disabled', 'description', 'reason'] as const;

  declare label: string;
  declare value: string;
  declare icon: string;
  declare size: string;
  declare disabled: string;
  declare description: string;
  declare reason: string;

  #told: MutationObserver | undefined;

  /** In a row of words and a tick, the reason has a line of its own. */
  protected override readonly reasonClasses = 'ir:basis-full!';

  /** A row has no one control to open a box beside, so its reason is always drawn in it. */
  protected override get reasonOnRequest(): boolean {
    return false;
  }

  protected override update(): void {
    const off = this.flag('disabled');
    // A row of two lines keeps its height in a list that scrolls, and a disabled one has room for its reason.
    this.paint(`${this.space(['size'])} ${off || this.hasAttribute('description') ? 'ir:shrink-0' : ''} ${off ? 'ir:flex-wrap' : ''}`);
    // The option is its own control (self), so it says it is disabled on itself.
    if (off) {
      this.setAttribute('aria-disabled', 'true');
      this.dataset['irDisabled'] = '';
    } else if (this.dataset['irDisabled'] !== undefined) {
      this.removeAttribute('aria-disabled');
      delete this.dataset['irDisabled'];
    }
    this.#draw();
    this.raise(OPTION_CHANGED, {});
    if (this.#told === undefined && typeof MutationObserver !== 'undefined') {
      this.#told = new MutationObserver(() => this.#draw());
      this.#told.observe(this, { attributes: true, attributeFilter: [...TOLD] });
    }
  }

  #words: HTMLSpanElement | undefined;
  #lead: HTMLElement | undefined;
  #tick: HTMLElement | undefined;
  /** What the words were last drawn from, so a mark that changes nothing draws nothing. */
  #drawn = '';

  /** Its words, with the typed part heavier, and a tick when it is chosen. Hidden unless a behaviour lists it. */
  #draw(): void {
    const listed = this.hasAttribute('data-ir-listed-by');
    if (!listed && !this.hidden) this.hidden = true;
    const label = this.getAttribute('label') ?? '';
    const typed = listed ? (this.getAttribute('data-ir-typed') ?? '') : '';
    const description = this.getAttribute('description') ?? '';
    // The words are made once and kept; only what is inside them changes (0053, answer 1).
    if (this.#words === undefined) {
      // One drawn on a server holds its words, its icon and its tick already (issue 421).
      this.#words = this.querySelector<HTMLSpanElement>(':scope > span:not([data-ir-icon], [data-ir-reason])') ?? document.createElement('span');
      this.#words.className = 'ir:min-w-0 ir:flex-1';
      this.#lead = this.querySelector<HTMLElement>(':scope > [data-ir-lead]') ?? undefined;
      this.#tick = this.querySelector<HTMLElement>(':scope > [data-ir-icon]:not([data-ir-lead])') ?? undefined;
    }
    const words = this.#words;
    if (words.parentElement !== this) this.prepend(words);
    const icon = this.getAttribute('icon') ?? '';
    if (this.#lead !== undefined && this.#lead.getAttribute('data-ir-icon') !== icon) {
      this.#lead.remove();
      this.#lead = undefined;
    }
    if (icon !== '' && this.#lead === undefined) {
      this.#lead = drawIcon(icon);
      this.#lead.dataset['irLead'] = '';
    }
    if (this.#lead !== undefined && this.#lead.nextSibling !== words) this.insertBefore(this.#lead, words);
    const key = JSON.stringify([label, typed, description]);
    if (key !== this.#drawn) {
      this.#drawn = key;
      const at = typed === '' ? -1 : label.toLowerCase().indexOf(typed.toLowerCase());
      let shown: (string | Node)[] = [label];
      if (at >= 0) {
        const hit = document.createElement('span');
        hit.className = 'ir:font-semibold';
        hit.textContent = label.slice(at, at + typed.length);
        shown = [label.slice(0, at), hit, label.slice(at + typed.length)].filter(piece => piece !== '');
      }
      if (description !== '') {
        const second = document.createElement('span');
        second.className = 'ir:block ir:text-ir-size-small ir:text-ir-muted';
        second.textContent = description;
        shown.push(second);
      }
      words.replaceChildren(...shown);
    }
    const picked = this.getAttribute('data-ir-picked');
    const chosen = listed && (picked === null ? this.hasAttribute('data-ir-chosen') : picked === 'true');
    if (chosen && this.#tick === undefined) this.#tick = drawIcon('check');
    if (chosen && this.#tick !== undefined && this.#tick.parentElement !== this) this.insertBefore(this.#tick, this.querySelector(':scope > [data-ir-reason]'));
    if (!chosen) this.#tick?.remove();
  }
}

reflect(IrOption);
