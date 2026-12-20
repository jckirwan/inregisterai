import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';

/**
 * `ir-disclosure`: words that open to show more. Props: `open`, `group`. Text slot: `summary` (required). Slot: `body` (its children).
 *
 * It draws the browser's own `<details>` and `<summary>`. So the keyboard, the screen reader and the
 * open and closed state all come from the browser, with no script. The summary is the one thing that is pressed.
 * `size`, `leading` and `tracking` are steps for the words of the summary and of what opens, and `weight` for the summary's. `paddingblock` is the room above and below the summary, `paddinginline` the room at the sides of the summary, `bodyinline` the room at the sides of what opens, and `paddingend` the room under what opens. `bodystart` is the room above what opens. With `look: raised` each section is a raised surface joined to the next by a thin rule, as the brand's cards are. `icontone` is a step of the tone scale for the arrow, and `arrowalign` puts it level with the first line of the summary (start) or in the middle of it (center, the default).
 * `group` is the browser's own `name` for a `<details>`: disclosures with the same group open one at a time.
 * `open` can be changed by the page at any time. The person opening or closing it sets it too and the block raises `change` with `{ open }`.
 * Children: `stable`.
 * With no summary nothing is drawn, so there is never a control with no name.
 */
/** Each section under a rule, the rule of the last one the brand's last rule. */
const RULE = 'ir:ir-motion-disclosure ir:group ir:block ir:min-w-0 ir:border-b-(length:--rule-width) ir:in-[ir-disclosure:last-child]:border-b-(length:--disclosure-last-rule-width) ir:border-solid ir:border-ir-line';
/** Each section a raised surface joined to the next, a thin rule between two and the outer corners rounded. */
const RAISED = 'ir:ir-motion-disclosure ir:group ir:relative ir:block ir:min-w-0 ir:bg-ir-surface ir:shadow-(--card-shadow) ir:in-[ir-disclosure:first-child]:rounded-t-ir-control ir:in-[ir-disclosure:last-child]:rounded-b-ir-control ir:in-[ir-disclosure:not(:first-child)]:before:absolute ir:in-[ir-disclosure:not(:first-child)]:before:inset-x-0 ir:in-[ir-disclosure:not(:first-child)]:before:-top-px ir:in-[ir-disclosure:not(:first-child)]:before:h-px ir:in-[ir-disclosure:not(:first-child)]:before:bg-ir-line ir:in-[ir-disclosure:not(:first-child)]:before:content-[\'\']';
const SUMMARY = 'ir:ir-focus ir:flex ir:min-h-(--disclosure-summary-height) ir:cursor-pointer ir:list-none ir:justify-between ir:gap-ir-3 ir:font-ir-body ir:text-ir-ink ir:[&::-webkit-details-marker]:hidden';
const BODY = 'ir:flex ir:flex-col ir:gap-ir-3 ir:font-ir-body ir:text-ir-ink';

export class IrDisclosure extends IrBlock {
  static readonly observedAttributes = ['summary', 'open', 'group', 'tap', 'size', 'weight', 'leading', 'paddingblock', 'paddinginline', 'paddingend', 'bodyinline', 'bodystart', 'icontone', 'arrowalign', 'look', 'tracking'] as const;

  declare summary: string;
  declare open: string;
  declare group: string;
  declare size: string;
  declare weight: string;
  declare leading: string;
  declare paddingblock: string;
  declare paddinginline: string;
  declare paddingend: string;
  declare bodyinline: string;
  declare icontone: string;
  declare arrowalign: string;
  declare bodystart: string;
  declare tracking: string;
  declare look: string;

  #details: HTMLDetailsElement | undefined;
  #words: HTMLElement | undefined;
  #summary: HTMLElement | undefined;
  #arrow: HTMLElement | undefined;
  #panel: HTMLElement | undefined;
  #applied: string | null = null;

  /** Builds the details once, and moves what the page put inside the block into its body. */
  #build(): HTMLDetailsElement {
    const details = document.createElement('details');
    details.className = RULE;
    const summary = document.createElement('summary');
    summary.className = SUMMARY;
    const words = document.createElement('span');
    const arrow = drawIcon('down');
    this.#arrow = arrow;
    arrow.classList.add('ir:group-open:rotate-180', 'ir:ir-motion-turn');
    summary.append(words, arrow);
    const body = document.createElement('div');
    body.className = BODY;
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
    this.#summary = summary;
    this.#panel = body;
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
    // The room and the words are steps when the page gives them, and the block's own otherwise.
    const words = this.looks(['size', 'leading', 'tracking']);
    const heavy = this.looks(['weight']);
    const sized = this.hasAttribute('size') ? '' : 'ir:text-ir-size-body';
    const sides = this.looks(['paddinginline']);
    const bodySides = this.scaleStep('bodyinline', '') === '' ? '' : `ir-paddinginline-${this.scaleStep('bodyinline', '')}`;
    const above = this.hasAttribute('paddingblock') ? this.looks(['paddingblock']) : 'ir:py-ir-2';
    const topped = this.scaleStep('bodystart', '') === '' ? '' : `ir-paddingstart-${this.scaleStep('bodystart', '')}`;
    const under = this.hasAttribute('paddingend') ? this.looks(['paddingend']) : this.hasAttribute('paddingblock') ? this.looks(['paddingblock']).replace('ir-paddingblock-', 'ir-paddingend-') : 'ir:pb-ir-3';
    const across = this.choice('arrowalign', ['center', 'start'] as const, 'center') === 'start' ? 'ir:items-start' : 'ir:items-center';
    this.#details?.setAttribute('class', this.choice('look', ['rule', 'raised'] as const, 'rule') === 'raised' ? RAISED : RULE);
    this.#summary?.setAttribute('class', `${SUMMARY} ${across} ${sized} ${above} ${sides} ${words} ${heavy}`.replace(/\s+/g, ' ').trim());
    this.#panel?.setAttribute('class', `${BODY} ${sized} ${under} ${topped} ${bodySides} ${words}`.replace(/\s+/g, ' ').trim());
    for (const old of [...(this.#arrow?.classList ?? [])].filter(name => name.startsWith('ir-icontone-'))) this.#arrow?.classList.remove(old);
    if (this.scaleStep('icontone', '') !== '') this.#arrow?.classList.add(`ir-icontone-${this.scaleStep('icontone', '')}`);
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
