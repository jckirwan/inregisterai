import { IrBlock, reflect } from './base.ts';

const RANKS = ['1', '2', '3', '4'] as const;

const RANK_TAGS = { '1': 'h1', '2': 'h2', '3': 'h3', '4': 'h4' } as const;

/** Every rank is a share of the brand's one heading size, so the size itself is still a setting. */
const RANK_CLASSES: Readonly<Record<(typeof RANKS)[number], string>> = {
  '1': 'ir-title-fill text-[length:calc(var(--heading-size)*1.2)]',
  '2': 'text-ir-size-heading',
  '3': 'text-[length:calc(var(--heading-size)*0.85)]',
  '4': 'text-[length:calc(var(--heading-size)*0.7)]',
};

/** At display size every rank is a share of the brand's one display size. */
const DISPLAY_CLASSES: Readonly<Record<(typeof RANKS)[number], string>> = {
  '1': 'ir-title-fill text-[length:var(--display-size)]',
  '2': 'text-[length:calc(var(--display-size)*0.62)]',
  '3': 'text-[length:calc(var(--display-size)*0.46)]',
  '4': 'text-[length:calc(var(--display-size)*0.3)]',
};

/**
 * `ir-heading`: a heading. Props: `rank` (1, 2, 3 or 4) and `display`. Text slot: `text`.
 *
 * Rank 1 is the page's own title. A page has exactly one. With no rank it is a rank 2 heading, for a section.
 */
export class IrHeading extends IrBlock {
  static readonly observedAttributes = ['text', 'rank', 'display'] as const;

  declare text: string;
  declare rank: string;
  declare display: string;

  protected override update(): void {
    this.paint('block');
    const rank = this.choice('rank', RANKS, '2');
    const heading = this.inner(RANK_TAGS[rank]);
    // At display size the rank still says where the heading sits in the outline. Only its size changes: rank 1 is the
    // brand's display size, and each rank below is a share of it.
    const size = this.flag('display') ? DISPLAY_CLASSES[rank] : RANK_CLASSES[rank];
    heading.className = `ir-type-heading text-ir-ink ${this.flag('display') ? 'leading-[0.95] text-balance' : 'leading-tight'} ${size}`;
    heading.textContent = this.getAttribute('text') ?? '';
  }
}

reflect(IrHeading);
