import { IrBlock, reflect } from './base.ts';

/**
 * `ir-quote`: a quotation, with its source. Text slots: `text`, and `source` when it is known. With `edge` set to `line`, its side rule takes the line colour.
 *
 * It draws a real `<blockquote>`. The source goes in a `<cite>` under the words.
 */
export class IrQuote extends IrBlock {
  static readonly observedAttributes = ['text', 'source', 'size', 'weight', 'face', 'tone', 'align', 'clamp', 'truncate', 'edge'] as const;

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
    this.paint('ir:block ir:min-w-0');
    const figure = this.inner('figure');
    // With no line the panel it stands in marks it, and gives it its room. Line is the brand's quiet line colour.
    const edge = this.choice('edge', ['action', 'line', 'none'] as const, 'action');
    figure.className = `${edge === 'none' ? '' : `ir:ps-ir-4 ${edge === 'line' ? 'ir:ir-frame-quote-line' : 'ir:ir-frame-quote'}`} ir:flex ir:flex-col ir:gap-ir-2 ir:py-ir-1`.trim();
    const quote = document.createElement('blockquote');
    const words = document.createElement('p');
    // A quotation is set at the lede size and in the text tone, unless a page names a step.
    words.className = `ir:ir-type-quote ir:max-w-[60ch] ir:font-ir-body ir:leading-snug ir:text-pretty ${this.scaleStep('size', '') === '' ? 'ir-size-lede' : ''} ${this.scaleStep('tone', '') === '' ? 'ir:text-ir-ink' : ''} ${this.looks()} ${this.behave()}`;
    words.textContent = this.getAttribute('text') ?? '';
    quote.append(words);
    figure.replaceChildren(quote);
    const source = this.getAttribute('source') ?? '';
    if (source === '') return;
    const caption = document.createElement('figcaption');
    const cite = document.createElement('cite');
    cite.className = "ir:font-ir-body ir:text-ir-size-small ir:font-normal ir:not-italic ir:text-ir-muted ir:before:content-['–_']";
    cite.textContent = source;
    caption.append(cite);
    figure.append(caption);
  }
}

reflect(IrQuote);
