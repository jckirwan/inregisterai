import { IrBlock, reflect } from './base.ts';

/** `ir-divider`: a line between two sections. It draws a real `<hr>`, which screen readers announce as a break. */
export class IrDivider extends IrBlock {
  static readonly observedAttributes = [] as const;

  protected override update(): void {
    this.paint('block');
    this.inner('hr').className = 'ir-rule';
  }
}

reflect(IrDivider);
