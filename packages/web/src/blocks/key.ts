import { IrBlock, reflect } from './base.ts';

/** `ir-key`: a keyboard key, such as Enter. Text slot: `label`. */
export class IrKey extends IrBlock {
  static readonly observedAttributes = ['label'] as const;

  declare label: string;

  protected override update(): void {
    this.paint('inline-block');
    const key = this.inner('kbd');
    key.className = 'ir-frame-key inline-block rounded-ir-control bg-ir-surface px-ir-2 font-ir-code text-ir-size-small text-ir-ink';
    key.textContent = this.getAttribute('label') ?? '';
  }
}

reflect(IrKey);
