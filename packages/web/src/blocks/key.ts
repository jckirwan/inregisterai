import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';
import { ownToneClass } from './panel.ts';

/**
 * `ir-key`: a keyboard key, such as Enter. Props: `size`, `face`, `weight`, `tone`, `wash`, `washedge`, `round`, `edge`, `icon`, `iconalone`. Text slot: `label`.
 *
 * With `icon` a symbol from the brand's set stands before the words, and with `iconalone` in place of them: the words stay as
 * what a screen reader says.
 */
export class IrKey extends IrBlock {
  static readonly observedAttributes = ['label', 'size', 'face', 'weight', 'tone', 'wash', 'washedge', 'round', 'edge', 'icon', 'iconalone'] as const;

  declare label: string;
  declare size: string;
  declare face: string;
  declare weight: string;
  declare tone: string;
  declare wash: string;
  declare washedge: string;
  declare round: string;
  declare edge: string;
  declare icon: string;
  declare iconalone: string;

  protected override update(): void {
    this.paint('ir:inline-block');
    const key = this.inner('kbd');
    const icon = this.getAttribute('icon') ?? '';
    const frame = this.choice('edge', ['line', 'none'] as const, 'line') === 'none' ? '' : 'ir:ir-frame-key';
    const face = this.scaleStep('face', '') === '' ? 'ir:font-ir-code' : '';
    const size = this.scaleStep('size', '') === '' ? 'ir:text-ir-size-small' : '';
    const colour = this.scaleStep('tone', '') === '' ? 'ir:text-ir-ink' : '';
    const round = this.scaleStep('round', '') === '' ? 'ir:rounded-ir-control' : '';
    key.className = `${frame} ${icon === '' ? 'ir:inline-block' : 'ir:inline-flex ir:items-center ir:gap-ir-1'} ${round} ir:bg-ir-surface ir:px-ir-2 ${face} ${size} ${colour} ${this.looks(['size', 'face', 'weight', 'tone', 'wash', 'round'])} ${ownToneClass(this.scaleStep('wash', ''))}${this.flag('washedge') ? ' ir-washedge' : ''}`.replace(/\s+/g, ' ').trim();
    const label = this.getAttribute('label') ?? '';
    if (icon === '') {
      this.setText(key, label);
      return;
    }
    const words = document.createElement('span');
    words.textContent = label;
    if (this.flag('iconalone')) words.className = 'ir:sr-only';
    this.fillWith(key, [drawIcon(icon), words]);
  }
}

reflect(IrKey);
