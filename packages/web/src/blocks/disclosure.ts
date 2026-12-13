import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';

/**
 * `ir-disclosure`: words that open to show more. Props: `open`, `group`. Text slot: `summary` (required). Slot: `body` (its children).
 *
 * It draws the browser's own `<details>` and `<summary>`. So the keyboard, the screen reader and the
 * open and closed state all come from the browser, with no script. The summary is the one thing that is pressed.
 * `group` is the browser's own `name` for a `<details>`: disclosures with the same group open one at a time.
 * `open` can be changed by the page at any time. The person opening or closing it sets it too and the block raises `change` with `{ open }`.
 * Children: `stable`.
 * With no summary nothing is drawn, so there is never a control with no name.
 */
export class IrDisclosure extends IrBlock {
  static readonly observedAttributes = ['summary', 'open', 'group', 'tap'] as const;

  declare summary: string;
  declare open: string;
  declare group: string;

  #details: HTMLDetailsElement | undefined;
  #words: HTMLElement | undefined;
  #applied: string | null = null;

  /** Builds the details once, and moves what the page put inside the block into its body. */
  #build(): HTMLDetailsElement {
    const details = document.createElement('details');
    details.className = 'ir:ir-motion-disclosure ir:group ir:block ir:min-w-0 ir:border-b-(length:--rule-width) ir:border-solid ir:border-ir-line';
    const summary = document.createElement('summary');
    summary.className =
      'ir:ir-focus ir:flex ir:min-h-ir-tap ir:cursor-pointer ir:list-none ir:items-center ir:justify-between ir:gap-ir-3 ir:py-ir-2 ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink ir:[&::-webkit-details-marker]:hidden';
    const words = document.createElement('span');
    const arrow = drawIcon('down');
    arrow.classList.add('ir:group-open:rotate-180', 'ir:ir-motion-turn');
    summary.append(words, arrow);
    const body = document.createElement('div');
    body.className = 'ir:flex ir:flex-col ir:gap-ir-3 ir:pb-ir-3 ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink';
    body.append(...this.childNodes);
    details.append(summary, body);
    // The person opening or closing it is the new setting, and the page hears of it.
    details.addEventListener('toggle', () => {
      if (details.open === this.flag('open')) return;
      // The start the page gave is kept, so a page drawn again can tell a person's choice from its own.
      if (this.dataset.irStarted === undefined) this.dataset.irStarted = this.getAttribute('open') ?? '';
      this.#applied = String(details.open);
      this.setAttribute('open', this.#applied);
      this.raise('change', { open: details.open });
    });
    this.guardChildren(() => [this.#details]);
    this.#details = details;
    this.#words = words;
    return details;
  }

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const details = this.#details ?? this.#build();
    const summary = this.getAttribute('summary') ?? '';
    if (summary === '') {
      details.remove();
      this.dataset.irMissing = 'summary';
      return;
    }
    delete this.dataset.irMissing;
    if (details.parentElement !== this) this.append(details);
    if (this.#words !== undefined) this.#words.textContent = summary;
    this.pass(details, 'name', this.getAttribute('group'));
    // `open` follows the page when it changes. A person's own choice is kept when another setting changes.
    const open = this.getAttribute('open');
    if (open !== this.#applied) {
      this.#applied = open;
      details.open = this.flag('open');
    }
  }
}

reflect(IrDisclosure);
