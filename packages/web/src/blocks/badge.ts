import { IrBlock, reflect } from './base.ts';

/**
 * How a badge and a tag look. A compact label: a fixed height, medium weight, small type.
 * It is as round as the brand rounds its controls (a pill where the radius is more than zero, square where it is zero).
 * The surface, the words and the edge are brand settings. A badge is not a control, so it has no hover.
 */
export const BADGE_LOOK =
  'ir-frame-badge ir-type-badge rounded-[calc(var(--radius-control)*99)] bg-ir-badge-surface font-ir-body text-(length:--text-badge) leading-none font-medium text-ir-badge-ink';

/** `ir-badge`: a short label that marks a status or a role. Setting: `fill`. Text slot: `label`. */
export class IrBadge extends IrBlock {
  static readonly observedAttributes = ['label', 'fill'] as const;

  declare label: string;
  declare fill: string;

  protected override update(): void {
    this.paint('inline-block align-middle');
    const badge = this.inner('span');
    badge.className = `${BADGE_LOOK} inline-flex h-(--badge-height) items-center whitespace-nowrap px-ir-2 ${this.looks(['fill'])}`;
    badge.textContent = this.getAttribute('label') ?? '';
  }
}

reflect(IrBadge);
