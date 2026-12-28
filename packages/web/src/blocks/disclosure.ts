import { IrBlock, reflect } from './base.ts';
import { drawIcon, withIcon } from './icons.ts';

/**
 * `ir-disclosure`: words that open to show more. Props: `open`, `group`, `icon`. Text slot: `summary` (required). Slot: `body` (its children).
 *
 * It draws the browser's own `<details>` and `<summary>`. So the keyboard, the screen reader and the
 * open and closed state all come from the browser, with no script. The summary is the one thing that is pressed.
 * How it looks is the brand's, as a tab's is: the size, weight, line height and letter spacing of its words, the room above and below the summary, at its sides and under what opens, the room above and at the sides of what opens, the colour and place of the arrow, and the surface, shadow, corner and joining rule of a raised stack are all `--disclosure-*` settings (0059). A page varies only whether it is open and which group it is in.
 * `group` is the browser's own `name` for a `<details>`: disclosures with the same group open one at a time.
 * `open` can be changed by the page at any time. The person opening or closing it sets it too and the block raises `change` with `{ open }`.
 * Children: `stable`.
 * With no summary nothing is drawn, so there is never a control with no name.
 */
/** Each section under the brand's rule, the rule of the last one its own. A brand that draws raised sections sets a surface, a shadow and a radius, and no rules. */
const SECTION = [
  'ir:ir-motion-disclosure ir:group ir:relative ir:block ir:min-w-0 ir:bg-(--disclosure-surface) ir:shadow-(--disclosure-shadow) ir:border-b-(length:--disclosure-rule-width) ir:in-[ir-disclosure:last-child]:border-b-(length:--disclosure-last-rule-width) ir:border-solid ir:border-ir-line',
  'ir:in-[ir-disclosure:first-child]:rounded-t-(--disclosure-radius) ir:in-[ir-disclosure:last-child]:rounded-b-(--disclosure-radius)',
  "ir:in-[ir-disclosure:not(:first-child)]:before:absolute ir:in-[ir-disclosure:not(:first-child)]:before:inset-x-0 ir:in-[ir-disclosure:not(:first-child)]:before:-top-px ir:in-[ir-disclosure:not(:first-child)]:before:h-(--disclosure-join-width) ir:in-[ir-disclosure:not(:first-child)]:before:bg-ir-line ir:in-[ir-disclosure:not(:first-child)]:before:content-['']",
].join(' ');
const WORDS = 'ir:text-(length:--disclosure-size) ir:leading-(--disclosure-leading,inherit) ir:tracking-(--disclosure-tracking,inherit)';
const SUMMARY = `ir:ir-focus ir:flex ir:min-h-(--disclosure-summary-height) ir:cursor-pointer ir:list-none ir:[align-items:var(--disclosure-arrow-align)] ir:justify-between ir:gap-ir-3 ir:px-(--disclosure-padding-inline) ir:py-(--disclosure-padding-block) ir:font-ir-body ir:font-(weight:--disclosure-weight,inherit) ${WORDS} ir:text-ir-ink ir:[&::-webkit-details-marker]:hidden`;
const BODY = `ir:flex ir:flex-col ir:gap-ir-3 ir:pt-(--disclosure-body-start) ir:pb-(--disclosure-padding-end) ir:px-(--disclosure-body-inline) ir:font-ir-body ${WORDS} ir:text-ir-ink`;
// Which way the arrow points, closed and open, is the brand's. Closed it is mirrored right to left, so a right arrow points left.
const ARROW = 'ir:rotate-(--disclosure-arrow-turn) ir:rtl:-rotate-(--disclosure-arrow-turn) ir:group-open:rotate-(--disclosure-arrow-open-turn) ir:ir-motion-turn ir:text-(color:--disclosure-icon-tone)';

export class IrDisclosure extends IrBlock {
  static readonly observedAttributes = ['summary', 'open', 'group', 'icon', 'disabled', 'reason', 'tap'] as const;

  declare summary: string;
  declare open: string;
  declare group: string;
  declare icon: string;

  #details: HTMLDetailsElement | undefined;
  #words: HTMLElement | undefined;
  #applied: string | null = null;

  /** Builds the details once, and moves what the page put inside the block into its body. Drawn on a server, it is there already. */
  #build(): HTMLDetailsElement {
    // The server's own details is kept with what it holds, so one the reader has opened stays open. In a second one round it, the
    // body would be opened twice (issue 421).
    const drawn = [...this.children].find((child): child is HTMLDetailsElement => child.localName === 'details' && child.className === SECTION);
    const details = drawn ?? document.createElement('details');
    details.className = SECTION;
    const summary = document.createElement('summary');
    summary.className = SUMMARY;
    const words = document.createElement('span');
    const arrow = drawIcon('down');
    arrow.classList.add(...ARROW.split(' '));
    summary.append(words, arrow);
    if (drawn === undefined) {
      const body = document.createElement('div');
      body.className = BODY;
      body.append(...this.childNodes);
      details.append(summary, body);
    } else {
      drawn.querySelector(':scope > summary')?.replaceWith(summary);
      this.#applied = this.getAttribute('open');
    }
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
    const icon = this.getAttribute('icon') ?? '';
    if (this.#words !== undefined) {
      this.pass(this.#words, 'class', icon === '' ? null : 'ir:flex ir:items-center ir:gap-ir-2');
      this.fillWith(this.#words, withIcon(summary, icon, 'start'));
    }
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
