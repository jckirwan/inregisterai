import { IrBlock, reflect } from './base.ts';

const SPREADS = ['start', 'center', 'end', 'apart', 'around', 'evenly'] as const;
const GROWS = ['none', 'first', 'second', 'third', 'last'] as const;
const ALIGNS = ['start', 'center', 'end', 'baseline', 'stretch'] as const;

const SPREAD_CLASSES: Readonly<Record<(typeof SPREADS)[number], string>> = {
  start: 'ir:justify-start',
  center: 'ir:justify-center',
  end: 'ir:justify-end',
  apart: 'ir:justify-between',
  around: 'ir:justify-around',
  evenly: 'ir:justify-evenly',
};

/** Which item grows. A row that names no `align` lines its items up the way its `grow` suits. */
const GROW_CLASSES: Readonly<Record<(typeof GROWS)[number], { readonly grow: string; readonly align: string }>> = {
  none: { grow: '', align: 'ir:items-center' },
  first: { grow: 'ir:@sm:*:first:grow', align: 'ir:items-end' },
  // Any other item grows at every width and sits on the middle of the line, as a divider after a title does.
  second: { grow: 'ir:*:nth-2:grow', align: 'ir:items-center' },
  third: { grow: 'ir:*:nth-3:grow', align: 'ir:items-center' },
  last: { grow: 'ir:*:last:grow', align: 'ir:items-center' },
};

const ALIGN_CLASSES: Readonly<Record<(typeof ALIGNS)[number], string>> = {
  start: 'ir:items-start',
  center: 'ir:items-center',
  end: 'ir:items-end',
  baseline: 'ir:items-baseline',
  stretch: 'ir:items-stretch',
};

const NARROWS = ['stack', 'wrap'] as const;

// What a narrow row does: give every item its own line, or let short items such as links share lines.
const NARROW_CLASSES: Readonly<Record<(typeof NARROWS)[number], string>> = {
  stack: 'ir:*:basis-full ir:@sm:*:basis-auto',
  wrap: 'ir:*:basis-auto',
};

// The row's own spacing, used unless a page names a gap step.
const NARROW_GAPS: Readonly<Record<(typeof NARROWS)[number], string>> = {
  stack: 'ir:gap-ir-3',
  wrap: 'ir:gap-x-ir-4 ir:gap-y-ir-2',
};

/**
 * `ir-row`: places blocks side by side when its own box is wide enough, and stacks them when it is not.
 * Props: `spread`, `align`, `grow`, `narrow`, `gap`, `padding`, `paddinginline`, `paddingblock`. Slot: `items` (its children).
 *
 * `spread` says where the items sit along the row and how the room left over is shared (start, center, end, apart, around,
 * evenly). `align` says how they line up across it; left out, it follows `grow`. `spread` and a growing item fight, because
 * the item takes the room spread would share out, so the check refuses the two together (IR136).
 *
 * The row is a size container, so it takes the width its parent gives it (`w-full`). Without that it would measure zero inside another row or a centred stack.
 * Below Tailwind's `sm` container size (24rem) a row with `narrow` set to `stack` gives every item a full line. With `wrap` the items keep
 * their own width and wrap onto as few lines as they fit. Left out, a row with `grow` set to `first` stacks and any other row wraps. At or above it the items sit on
 * one line. Screen size plays no part.
 */
export class IrRow extends IrBlock {
  static readonly observedAttributes = ['spread', 'align', 'grow', 'narrow', 'gap', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare spread: string;
  declare align: string;
  declare grow: string;
  declare narrow: string;
  declare gap: string;

  protected override update(): void {
    const spread = this.choice('spread', SPREADS, 'start');
    const grow = this.choice('grow', GROWS, 'none');
    const align = ALIGNS.find(one => one === this.getAttribute('align'));
    // Items that grow (a field and its button) stack on a narrow row. Independent items, such as links or small buttons, share lines.
    const narrow = this.choice('narrow', NARROWS, grow === 'first' ? 'stack' : 'wrap');
    const gap = this.space(['gap']);
    const growing = GROW_CLASSES[grow];
    this.paint(
      `ir:@container ir:flex ir:w-full ir:min-w-0 ir:max-w-full ir:flex-wrap ir:*:min-w-0 ${NARROW_CLASSES[narrow]} ${gap === '' ? NARROW_GAPS[narrow] : gap} ${SPREAD_CLASSES[spread]} ${align === undefined ? growing.align : ALIGN_CLASSES[align]} ${growing.grow} ${this.space(['padding', 'paddinginline', 'paddingblock'])}`,
    );
  }
}

reflect(IrRow);
