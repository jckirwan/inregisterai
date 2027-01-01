import { IrBlock, reflect } from './base.ts';

/**
 * `ir-figure`: a picture or chart with its caption. Text slots: `caption`, `captionlead`, words in a heavier weight before it, and `captiontail`, the same after it. Slot: `body` (its children).
 *
 * It draws a real `<figure>` with a `<figcaption>`, so the caption belongs to what it describes.
 */
export class IrFigure extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['caption', 'captionlead', 'captiontail'] as const;

  declare caption: string;

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const figure = this.wrap('figure');
    figure.className = 'ir:flex ir:min-w-0 ir:flex-col ir:gap-ir-2';
    // It has one caption, the last. HTML that was changed on its way may hold more (0170).
    for (const one of figure.querySelectorAll(':scope > figcaption')) if (one !== figure.lastElementChild) one.remove();
    let caption = figure.lastElementChild;
    if (caption === null || caption.localName !== 'figcaption') {
      caption = document.createElement('figcaption');
      figure.append(caption);
    }
    caption.className = 'ir:font-ir-body ir:text-ir-size-small ir:text-ir-muted';
    const words = this.getAttribute('caption') ?? '';
    const lead = this.getAttribute('captionlead') ?? '';
    const tail = this.getAttribute('captiontail') ?? '';
    const heavy = (text: string): HTMLElement => {
      const strong = document.createElement('strong');
      strong.className = 'ir:font-(weight:--weight-semibold) ir:text-ir-ink';
      strong.textContent = text;
      return strong;
    };
    if (lead === '' && tail === '') this.setText(caption, words);
    else this.fillWith(caption, [...(lead === '' ? [] : [heavy(lead), document.createTextNode(' ')]), document.createTextNode(words), ...(tail === '' ? [] : [document.createTextNode(' '), heavy(tail)])]);
  }
}

reflect(IrFigure);
