import { IrBlock, reflect } from './base.ts';

/**
 * `ir-scroll-box`: an area that scrolls inside itself. Text slot: `label` (required). Slot: `body` (its children).
 *
 * A box that scrolls must be reachable from the keyboard, and something that can be reached must have a name.
 * So the label is required, and it is what a screen reader calls the area. How tall the box may grow is a setting.
 */
export class IrScrollBox extends IrBlock {
  static readonly observedAttributes = ['label'] as const;

  declare label: string;

  protected override update(): void {
    this.paint('ir:ir-focus ir:ir-frame-rule ir:block ir:max-h-ir-scroll ir:min-w-0 ir:overflow-auto ir:rounded-ir-card ir:p-ir-3 ir:[scrollbar-color:var(--color-muted)_transparent] ir:[scrollbar-width:thin]');
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.dataset.irMissing = 'label';
      this.removeAttribute('role');
      this.removeAttribute('aria-label');
      this.removeAttribute('tabindex');
      return;
    }
    delete this.dataset.irMissing;
    this.setAttribute('role', 'region');
    this.setAttribute('aria-label', label);
    this.tabIndex = 0;
  }
}

reflect(IrScrollBox);
