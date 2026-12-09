import { IrBlock, reflect } from './base.ts';

/** `ir-highlight`: marks words as found or important. Text slot: `text`. */
export class IrHighlight extends IrBlock {
  static readonly observedAttributes = ['text'] as const;

  declare text: string;

  protected override update(): void {
    this.paint('inline');
    const mark = this.inner('mark');
    mark.className = 'bg-ir-mark-surface px-ir-1 font-ir-body text-ir-size-body text-ir-mark-ink';
    mark.textContent = this.getAttribute('text') ?? '';
  }
}

reflect(IrHighlight);
