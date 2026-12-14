import { IrBlock, reflect } from './base.ts';

/** `ir-hidden-text`: words read aloud by a screen reader and not shown. Text slot: `text`. */
export class IrHiddenText extends IrBlock {
  static readonly observedAttributes = ['text'] as const;

  declare text: string;

  protected override update(): void {
    this.paint('ir:contents');
    const span = this.inner('span');
    span.className = 'ir:sr-only';
    this.setText(span, this.getAttribute('text') ?? '');
  }
}

reflect(IrHiddenText);
