import { IrBlock, reflect } from './base.ts';
import { blockTag } from './register.ts';

/**
 * `ir-segmented`: one choice out of a few, drawn as joined segments. Prop: `density`. Text slot: `label` (required).
 * Slot: `items` (`radio` blocks that share a name).
 *
 * It is a `radiogroup` named by its label. Each radio keeps its real input, so the arrow keys move between the segments and
 * the browser keeps one chosen. The chosen segment has a heavier inside edge and bold words, so it does not rest on colour.
 * Anything that is not a radio is left out. With no label, nothing is drawn.
 */
export class IrSegmented extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['label', 'density', 'tap'] as const;

  declare label: string;
  declare density: string;

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const text = this.getAttribute('label') ?? '';
    if (text === '') {
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    const group = this.wrap('div');
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', text);
    group.className = 'ir:ir-segments';
    for (const child of [...group.children]) if (child.localName !== blockTag('radio')) child.remove();
  }
}

reflect(IrSegmented);
