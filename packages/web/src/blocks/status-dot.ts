import { IrBlock, reflect } from './base.ts';

const STATES = ['online', 'away', 'offline'] as const;

const STATE_CLASSES: Readonly<Record<(typeof STATES)[number], string>> = {
  online: 'ir:ir-dot-online',
  away: 'ir:ir-dot-away',
  offline: 'ir:ir-dot-offline',
};

/**
 * `ir-status-dot`: a small mark for online, away or offline. Props: `state`, `fill`, `tone`, `iconsize`, `ring`, `fill`, `round`, which squares the mark, as for a key. `decorative`. Text slot: `label` (required).
 *
 * The three marks differ in shape: a filled dot, a ring, and a ring with a bar through it. Colour is never the only sign.
 * The label is what a screen reader says. With no label nothing is drawn.
 */
export class IrStatusDot extends IrBlock {
  static readonly observedAttributes = ['label', 'state', 'fill', 'tone', 'iconsize', 'ring', 'motion', 'round', 'width', 'decorative'] as const;

  declare label: string;
  declare state: string;
  declare fill: string;
  declare tone: string;
  declare iconsize: string;
  declare ring: string;
  declare motion: string;
  declare round: string;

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
    // Beside words that already say it, the mark is a picture only: a screen reader passes over it.
    const passed = this.flag('decorative');
    this.pass(dot, 'role', passed ? null : 'img');
    this.pass(dot, 'aria-label', passed ? null : label);
    this.pass(dot, 'aria-hidden', passed ? 'true' : null);
    dot.className = `ir:box-border ir:inline-block ir:size-ir-dot ir:shrink-0 ${this.hasAttribute('round') ? '' : 'ir:rounded-full'} ${STATE_CLASSES[this.choice('state', STATES, 'offline')]} ${this.looks(['fill', 'round'])}`;
    // A step of the icon scale sizes the mark, and a tone colours it. A tone is held readable on the brand's surfaces.
    const size = this.scaleStep('iconsize', '');
    if (size !== '') {
      dot.classList.remove('ir:size-ir-dot');
      dot.classList.add(`ir-iconsize-${size}`);
    }
    const tone = this.scaleStep('tone', '');
    if (tone !== '') dot.classList.add(`ir-tone-${tone}`, 'ir-dot-tone');
    if (this.hasAttribute('ring')) dot.classList.add(...this.looks(['ring']).split(' ').filter(name => name !== ''), 'ir:[box-shadow:var(--ir-ring)]');
    // A swatch of a legend at another size: a step of the media scale for its width, and as tall as it is wide.
    const wide = this.looks(['width']);
    if (wide !== '') {
      dot.classList.remove('ir:size-ir-dot');
      dot.classList.add(...wide.split(' '), 'ir:aspect-square');
    }
  }
}

reflect(IrStatusDot);
