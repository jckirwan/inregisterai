import { IrBlock, reflect } from './base.ts';
import { inline } from './inline.ts';

/**
 * `ir-busy`: shows that something is loading. Settings: `size`, `tone`, `fill`, `look`, `thickness`, `track`. Text slot: `label` (required).
 *
 * It draws a turning ring inside a `<div role="status">`, with the label as words only a screen reader gets.
 * The ring stands still for people who ask for less motion. With no label nothing is drawn.
 * `size` is a step of the icon scale, so a busy ring can fill an empty place. Without it the ring is the shared icon size.
 */
export class IrBusy extends IrBlock {
  static readonly observedAttributes = ['label', 'size', 'tone', 'fill', 'look', 'thickness', 'track'] as const;

  declare label: string;
  declare size: string;
  declare look: string;
  declare thickness: string;
  declare track: string;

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
    // A box of its own line, not an inline one, so a line of words round it does not push the sign off its middle.
    box.className = 'ir:flex ir:items-center';
    const size = this.scaleStep('size', '');
    const tone = this.scaleStep('tone', '');
    const look = this.choice('look', ['ring', 'dots', 'bars', 'square'] as const, 'ring');
    const sized = size === '' ? 'ir:size-ir-icon' : `ir-iconsize-${size}`;
    const fill = this.scaleStep('fill', '');
    const coloured = tone === '' ? '' : `ir-tone-${tone}`;
    // A data colour is drawn as a tone is: the current colour, written on the ring, so the stylesheet grows by nothing.
    const toned = tone !== '' || fill !== '';
    const ring = document.createElement('span');
    ring.setAttribute('aria-hidden', 'true');
    if (look === 'ring') {
      ring.className = `${toned ? `ir:ir-ring-current ${coloured}` : 'ir:ir-ring'} ir:block ${sized} ${this.space(['thickness'])} ir:motion-safe:ir-turning`;
      // With no track, three quarters of the ring are drawn and the rest is nothing.
      if (this.choice('track', ['pale', 'none'] as const, 'pale') === 'none') {
        inline(ring, { 'border-inline-color': toned ? 'currentColor' : 'var(--color-text)', 'border-block-end-color': 'transparent' });
      }
    } else {
      ring.className = `ir:ir-marks ${sized} ${coloured}`;
      ring.setAttribute('data-ir-marks', look);
      if (tone === '') inline(ring, { color: fill === '' ? 'var(--color-action)' : `var(--${fill})` });
      ring.append(...Array.from({ length: look === 'square' ? 4 : 3 }, () => document.createElement('i')));
    }
    if (fill !== '' && look === 'ring') inline(ring, { color: `var(--${fill})` });
    const words = document.createElement('span');
    words.className = 'ir:sr-only';
    words.textContent = label;
    box.replaceChildren(ring, words);
  }
}

reflect(IrBusy);
