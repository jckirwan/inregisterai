import { IrBlock, reflect } from './base.ts';

/** `ir-highlight`: marks words as found or important. Text slot: `text`. */
export class IrHighlight extends IrBlock {
  static readonly observedAttributes = ['text'] as const;

  declare text: string;

  protected override update(): void {
    this.paint('ir:inline');
    const mark = this.inner('mark');
    mark.className = 'ir:bg-ir-mark-surface ir:px-ir-1 ir:font-ir-body ir:text-ir-size-body ir:text-ir-mark-ink';
    this.setText(mark, this.getAttribute('text') ?? '');
  }
}

reflect(IrHighlight);
