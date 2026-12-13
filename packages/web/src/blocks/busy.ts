import { IrBlock, reflect } from './base.ts';

/**
 * `ir-busy`: shows that something is loading. Setting: `size`. Text slot: `label` (required).
 *
 * It draws a turning ring inside a `<div role="status">`, with the label as words only a screen reader gets.
 * The ring stands still for people who ask for less motion. With no label nothing is drawn.
 * `size` is a step of the icon scale, so a busy ring can fill an empty place. Without it the ring is the shared icon size.
 */
export class IrBusy extends IrBlock {
  static readonly observedAttributes = ['label', 'size'] as const;

  declare label: string;
  declare size: string;

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    this.paint('ir:inline-block');
    const box = this.inner('div');
    box.setAttribute('role', 'status');
    box.className = 'ir:inline-flex ir:items-center';
    const ring = document.createElement('span');
    ring.setAttribute('aria-hidden', 'true');
    const size = this.scaleStep('size', '');
    ring.className = `ir:ir-ring ir:block ${size === '' ? 'ir:size-ir-icon' : `ir-iconsize-${size}`} ir:motion-safe:animate-spin`;
    const words = document.createElement('span');
    words.className = 'ir:sr-only';
    words.textContent = label;
    box.replaceChildren(ring, words);
  }
}

reflect(IrBusy);
