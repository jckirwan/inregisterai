import { IrBlock, reflect } from './base.ts';

/** `ir-inline-code`: a word or two of code inside a sentence. Text slot: `code`. Code reads the same way in every language. */
export class IrInlineCode extends IrBlock {
  static readonly observedAttributes = ['code'] as const;

  declare code: string;

  protected override update(): void {
    this.paint('ir:inline');
    const code = this.inner('code');
    code.dir = 'ltr';
    code.className = 'ir:font-ir-code ir:text-ir-size-small ir:text-ir-ink';
    this.setText(code, this.getAttribute('code') ?? '');
  }
}

reflect(IrInlineCode);
