import { IrBlock, reflect } from './base.ts';

/** `ir-key`: a keyboard key, such as Enter. Text slot: `label`. */
export class IrKey extends IrBlock {
  static readonly observedAttributes = ['label'] as const;

  declare label: string;

  protected override update(): void {
    this.paint('ir:inline-block');
    const key = this.inner('kbd');
    key.className = 'ir:ir-frame-key ir:inline-block ir:rounded-ir-control ir:bg-ir-surface ir:px-ir-2 ir:font-ir-code ir:text-ir-size-small ir:text-ir-ink';
    this.setText(key, this.getAttribute('label') ?? '');
  }
}

reflect(IrKey);
