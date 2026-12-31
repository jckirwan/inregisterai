import { IrBlock, reflect } from './base.ts';

/** `ir-inline-code`: a word or two of code inside a sentence. Text slot: `code`. Props: `weight`, `size` and `wash`, a fill behind it. Code reads the same way in every language. */
export class IrInlineCode extends IrBlock {
  static readonly observedAttributes = ['code', 'weight', 'size', 'wash'] as const;

  declare code: string;
  declare weight: string;

  protected override update(): void {
    this.paint('ir:inline');
    const code = this.inner('code');
    code.dir = 'ltr';
    const size = this.looks(['size']);
    const wash = this.scaleStep('wash', '');
    // A wash brings its own words colour, held readable on it, so the plain ink stands aside.
    const fill = wash === '' ? 'ir:text-ir-ink' : `ir-wash-${wash} ir:rounded-ir-control ir:px-ir-1`;
    code.className = `ir:font-ir-code ${size === '' ? 'ir:text-ir-size-small' : size} ${fill} ${this.looks(['weight'])}`.trim();
    this.setText(code, this.getAttribute('code') ?? '');
  }
}

reflect(IrInlineCode);
