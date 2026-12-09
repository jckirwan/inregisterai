import { IrBlock, reflect } from './base.ts';

/**
 * `ir-quote`: a quotation, with its source. Text slots: `text`, and `source` when it is known.
 *
 * It draws a real `<blockquote>`. The source goes in a `<cite>` under the words.
 */
export class IrQuote extends IrBlock {
  static readonly observedAttributes = ['text', 'source'] as const;

  declare text: string;
  declare source: string;

  protected override update(): void {
    this.paint('block min-w-0');
    const figure = this.inner('figure');
    figure.className = 'ir-frame-quote flex flex-col gap-ir-2 py-ir-1 ps-ir-4';
    const quote = document.createElement('blockquote');
    const words = document.createElement('p');
    words.className = 'ir-type-quote max-w-[60ch] font-ir-body text-[length:var(--text-lede)] leading-snug text-pretty text-ir-ink';
    words.textContent = this.getAttribute('text') ?? '';
    quote.append(words);
    figure.replaceChildren(quote);
    const source = this.getAttribute('source') ?? '';
    if (source === '') return;
    const caption = document.createElement('figcaption');
    const cite = document.createElement('cite');
    cite.className = "font-ir-body text-ir-size-small font-normal not-italic text-ir-muted before:content-['–_']";
    cite.textContent = source;
    caption.append(cite);
    figure.append(caption);
  }
}

reflect(IrQuote);
