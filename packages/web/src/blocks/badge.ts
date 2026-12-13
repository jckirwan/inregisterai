import { IrBlock, reflect } from './base.ts';

/**
 * How a badge and a tag look. A compact label: medium weight, set tight.
 * It is as round as the brand rounds its controls (a pill where the radius is more than zero, square where it is zero).
 * The surface, the words and the edge are brand settings. A badge is not a control, so it has no hover.
 */
export const BADGE_LOOK = 'ir:ir-frame-badge ir:ir-type-badge ir:rounded-[calc(var(--radius-control)*99)] ir:bg-ir-badge-surface ir:leading-none ir:font-medium ir:text-ir-badge-ink';

/**
 * The face, size and room of a badge or a tag. Each is a step of a brand scale when the page gives one, and the
 * compact default when it does not: the body face, small type, a fixed height and step 2 of space at each side.
 * A `paddingblock` step sets the room above and below, so the height then follows the words.
 * `step` reads a setting as a scale step, or gives an empty string.
 */
export function badgeSteps(step: (name: string) => string, height: 'ir:h-(--badge-height)' | 'ir:min-h-(--badge-height)'): string {
  const face = step('face');
  const size = step('size');
  const block = step('paddingblock');
  const inline = step('paddinginline');
  return [
    face === '' ? 'ir:font-ir-body' : `ir-face-${face}`,
    size === '' ? 'ir:text-(length:--text-badge)' : `ir-size-${size}`,
    block === '' ? height : `ir-paddingblock-${block}`,
    inline === '' ? '' : `ir-paddinginline-${inline}`,
  ]
    .filter(text => text !== '')
    .join(' ');
}

/** `ir-badge`: a short label that marks a status or a role. Settings: `fill`, `size`, `face`, `paddinginline`, `paddingblock`. Text slot: `label`. */
export class IrBadge extends IrBlock {
  static readonly observedAttributes = ['label', 'fill', 'size', 'face', 'paddinginline', 'paddingblock'] as const;

  declare label: string;
  declare fill: string;
  declare size: string;
  declare face: string;
  declare paddinginline: string;
  declare paddingblock: string;

  protected override update(): void {
    this.paint('ir:inline-block ir:align-middle');
    const badge = this.inner('span');
    const inline = this.scaleStep('paddinginline', '') === '' ? 'ir:px-ir-2' : '';
    badge.className = `${BADGE_LOOK} ${badgeSteps(name => this.scaleStep(name, ''), 'ir:h-(--badge-height)')} ir:inline-flex ir:items-center ir:whitespace-nowrap ${inline} ${this.looks(['fill'])}`.replace(/\s+/g, ' ').trim();
    badge.textContent = this.getAttribute('label') ?? '';
  }
}

reflect(IrBadge);
