import { IrBlock, reflect } from './base.ts';

/**
 * `ir-quote`: a quotation, with its source. Text slots: `text`, and `source` when it is known.
 *
 * It draws a real `<blockquote>`. The source goes in a `<cite>` under the words.
 */
export class IrQuote extends IrBlock {
  static readonly observedAttributes = ['text', 'source', 'size', 'weight', 'face', 'tone', 'align', 'clamp', 'truncate'] as const;

  declare text: string;
  declare source: string;
  declare size: string;
  declare weight: string;
  declare face: string;
  declare tone: string;
  declare align: string;
  declare clamp: string;
  declare truncate: string;

  protected override update(): void {
    this.paint('block min-w-0');
    const figure = this.inner('figure');
    figure.className = 'ir-frame-quote flex flex-col gap-ir-2 py-ir-1 ps-ir-4';
    const quote = document.createElement('blockquote');
    const words = document.createElement('p');
    // A quotation is set at the lede size and in the text tone, unless a page names a step.
    words.className = `ir-type-quote max-w-[60ch] font-ir-body leading-snug text-pretty ${this.scaleStep('size', '') === '' ? 'ir-size-lede' : ''} ${this.scaleStep('tone', '') === '' ? 'text-ir-ink' : ''} ${this.looks()} ${this.behave()}`;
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
