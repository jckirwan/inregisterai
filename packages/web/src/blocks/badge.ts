import { IrBlock, reflect } from './base.ts';
import { drawIcon } from './icons.ts';

/**
 * How a badge and a tag look. A compact label, set tight. Its weight and corners are in `badgeSteps`.
 * The surface, the words and the edge are brand settings. A badge is not a control, so it has no hover.
 */
export const BADGE_LOOK = 'ir:ir-frame-badge ir:ir-type-badge ir:bg-ir-badge-surface ir:leading-none ir:text-ir-badge-ink';

/** A badge or a tag in a step of the brand's tones: the same shape and type, with its words and edge in the tone and no fill. */
export const TONE_LOOK = 'ir:ir-frame-badge-tone ir:ir-type-badge ir:leading-none';

/** A symbol drawn before the words of a badge, at the brand's badge icon size. It is hidden from a screen reader. */
export function badgeIcon(name: string): HTMLElement {
  const icon = drawIcon(name);
  icon.classList.remove('ir:size-ir-icon');
  icon.classList.add('ir:size-(--badge-icon-size)', 'ir:shrink-0');
  return icon;
}

/**
 * The face, size, weight, corners and room of a badge or a tag. Each is a step of a brand scale when the page gives one,
 * and the compact default when it does not: the body face, small type, medium weight, as round as the brand rounds its
 * controls (a pill where the radius is more than zero, square where it is zero), a fixed height and step 2 of space at each side.
 * A `paddingblock` step sets the room above and below, so the height then follows the words.
 * `step` reads a setting as a scale step, or gives an empty string.
 */
export function badgeSteps(step: (name: string) => string, height: 'ir:h-(--badge-height)' | 'ir:min-h-(--badge-height)' | 'ir:min-h-(--tag-height)'): string {
  const words = height === 'ir:min-h-(--tag-height)' ? 'ir:text-(length:--text-tag)' : 'ir:text-(length:--text-badge)';
  const face = step('face');
  const size = step('size');
  const weight = step('weight');
  const round = step('round');
  const block = step('paddingblock');
  const inline = step('paddinginline');
  return [
    face === '' ? 'ir:font-ir-body' : `ir-face-${face}`,
    size === '' ? words : `ir-size-${size}`,
    weight === '' ? 'ir:font-medium' : `ir-weight-${weight}`,
    round === '' ? 'ir:rounded-[calc(var(--radius-control)*99)]' : `ir-round-${round}`,
    block === '' ? height : `ir-paddingblock-${block}`,
    inline === '' ? '' : `ir-paddinginline-${inline}`,
  ]
    .filter(text => text !== '')
    .join(' ');
}

/** `ir-badge`: a short label that marks a status or a role. Settings: `fill`, `wash`, `outline`, `size`, `face`, `weight`, `round`, `paddinginline`, `paddingblock`, `dashed`. Text slots: `label`, and `spokenlabel`, what a screen reader says in place of the letters. */
export class IrBadge extends IrBlock {
  static readonly observedAttributes = ['label', 'fill', 'wash', 'outline', 'size', 'face', 'weight', 'round', 'paddinginline', 'paddingblock', 'dashed', 'spokenlabel', 'washedge', 'case', 'tone', 'icon', 'maxwidth', 'ring', 'motion', 'iconplace'] as const;

  declare label: string;
  declare tone: string;
  declare maxwidth: string;
  declare ring: string;
  declare icon: string;
  declare fill: string;
  declare wash: string;
  declare outline: string;
  declare size: string;
  declare face: string;
  declare weight: string;
  declare round: string;
  declare paddinginline: string;
  declare paddingblock: string;
  declare dashed: string;
  declare spokenlabel: string;
  declare motion: string;

  protected override update(): void {
    this.paint(`ir:inline-block ir:align-middle${this.getAttribute('motion') === 'pulse' ? ' ir:ir-ping ir-ping-close' : ''}`);
    const badge = this.inner('span');
    const inline = this.scaleStep('paddinginline', '') === '' ? 'ir:px-ir-2' : '';
    // A fill or a wash brings its own words colour, so a tone counts only with neither.
    const tone = this.scaleStep('fill', '') === '' && this.scaleStep('wash', '') === '' ? this.looks(['tone']) : '';
    const icon = this.getAttribute('icon') ?? '';
    // With a widest width its words wrap, so it grows taller and nothing is cut.
    const wide = this.scaleStep('maxwidth', '') === '';
    badge.className = `${tone === '' ? BADGE_LOOK : `${TONE_LOOK} ${tone}`} ${badgeSteps(name => this.scaleStep(name, ''), wide ? 'ir:h-(--badge-height)' : 'ir:min-h-(--badge-height)')} ir:inline-flex ir:min-w-(--badge-height) ir:items-center ir:justify-center ${wide ? 'ir:whitespace-nowrap' : 'ir:text-center'} ${this.looks(['maxwidth', 'ring'])} ${this.hasAttribute('ring') ? 'ir:[box-shadow:var(--ir-ring)]' : ''} ${inline} ${icon === '' ? '' : 'ir:gap-ir-1'} ${this.looks(['fill', 'wash', 'outline'])} ${this.flag('dashed') ? 'ir:ir-badge-dashed!' : ''} ${this.flag('washedge') ? 'ir-washedge' : ''} ${this.letterCase()}`.replace(/\s+/g, ' ').trim();
    const letters = this.getAttribute('label') ?? '';
    const spoken = this.getAttribute('spokenlabel') ?? '';
    const symbol = icon === '' ? [] : [badgeIcon(icon)];
    const first = this.getAttribute('iconplace') === 'end' ? [] : symbol;
    const last = first === symbol ? [] : symbol;
    if (spoken === '') {
      if (symbol.length === 0) this.setText(badge, letters);
      else this.fillWith(badge, [...first, document.createTextNode(letters), ...last]);
      return;
    }
    // A plain span may not be given a name, so the letters are hidden from a screen reader and the words stand beside them.
    const seen = document.createElement('span');
    seen.setAttribute('aria-hidden', 'true');
    seen.textContent = letters;
    const said = document.createElement('span');
    said.className = 'ir:sr-only';
    said.textContent = spoken;
    this.fillWith(badge, [...first, seen, said, ...last]);
  }
}

reflect(IrBadge);
