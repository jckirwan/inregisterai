import { IrBlock, reflect } from './base.ts';

const STATES = ['online', 'away', 'offline'] as const;

const STATE_CLASSES: Readonly<Record<(typeof STATES)[number], string>> = {
  online: 'ir:ir-dot-online',
  away: 'ir:ir-dot-away',
  offline: 'ir:ir-dot-offline',
};

/**
 * `ir-status-dot`: a small mark for online, away or offline. Prop: `state`. Text slot: `label` (required).
 *
 * The three marks differ in shape: a filled dot, a ring, and a ring with a bar through it. Colour is never the only sign.
 * The label is what a screen reader says. With no label nothing is drawn.
 */
export class IrStatusDot extends IrBlock {
  static readonly observedAttributes = ['label', 'state', 'fill', 'motion'] as const;

  declare label: string;
  declare state: string;
  declare fill: string;
  declare motion: string;

  protected override update(): void {
    const label = this.getAttribute('label') ?? '';
    if (label === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    this.paint(`ir:inline-flex ir:items-center ir:align-middle${this.getAttribute('motion') === 'pulse' ? ' ir:ir-ping' : ''}`);
    const dot = this.inner('span');
    dot.setAttribute('role', 'img');
    dot.setAttribute('aria-label', label);
    dot.className = `ir:box-border ir:inline-block ir:size-ir-dot ir:shrink-0 ir:rounded-full ${STATE_CLASSES[this.choice('state', STATES, 'offline')]} ${this.looks(['fill'])}`;
  }
}

reflect(IrStatusDot);
