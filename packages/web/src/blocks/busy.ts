import { IrBlock, reflect } from './base.ts';

/**
 * `ir-busy`: shows that something is loading. Text slot: `label` (required).
 *
 * It draws a turning ring inside a `<div role="status">`, with the label as words only a screen reader gets.
 * The ring stands still for people who ask for less motion. With no label nothing is drawn.
 */
export class IrBusy extends IrBlock {
  static readonly observedAttributes = ['label'] as const;

  declare label: string;

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    this.paint('inline-block');
    const box = this.inner('div');
    box.setAttribute('role', 'status');
    box.className = 'inline-flex items-center';
    const ring = document.createElement('span');
    ring.setAttribute('aria-hidden', 'true');
    ring.className = 'ir-ring block size-ir-icon motion-safe:animate-spin';
    const words = document.createElement('span');
    words.className = 'sr-only';
    words.textContent = label;
    box.replaceChildren(ring, words);
  }
}

reflect(IrBusy);
