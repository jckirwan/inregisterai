import { IrBlock, reflect } from './base.ts';

/**
 * `ir-figure`: a picture or chart with its caption. Text slot: `caption`. Slot: `body` (its children).
 *
 * It draws a real `<figure>` with a `<figcaption>`, so the caption belongs to what it describes.
 */
export class IrFigure extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['caption'] as const;

  declare caption: string;

  protected override update(): void {
    this.paint('block min-w-0');
    const figure = this.wrap('figure');
    figure.className = 'flex min-w-0 flex-col gap-ir-2';
    let caption = figure.lastElementChild;
    if (caption === null || caption.localName !== 'figcaption') {
      caption = document.createElement('figcaption');
      figure.append(caption);
    }
    caption.className = 'font-ir-body text-ir-size-small text-ir-muted';
    caption.textContent = this.getAttribute('caption') ?? '';
  }
}

reflect(IrFigure);
