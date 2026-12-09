import { IrBlock, reflect } from './base.ts';

/** `ir-inline-code`: a word or two of code inside a sentence. Text slot: `code`. Code reads the same way in every language. */
export class IrInlineCode extends IrBlock {
  static readonly observedAttributes = ['code'] as const;

  declare code: string;

  protected override update(): void {
    this.paint('inline');
    const code = this.inner('code');
    code.dir = 'ltr';
    code.className = 'font-ir-code text-ir-size-small text-ir-ink';
    code.textContent = this.getAttribute('code') ?? '';
  }
}

reflect(IrInlineCode);
