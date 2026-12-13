import { IrBlock, reflect } from './base.ts';

const SPREADS = ['start', 'apart'] as const;
const GROWS = ['none', 'first', 'second', 'third', 'last'] as const;

const SPREAD_CLASSES: Readonly<Record<(typeof SPREADS)[number], string>> = {
  start: 'ir:justify-start',
  apart: 'ir:justify-between',
};

const GROW_CLASSES: Readonly<Record<(typeof GROWS)[number], string>> = {
  none: 'ir:items-center',
  first: 'ir:items-end ir:@sm:*:first:grow',
  // Any other item grows at every width and sits on the middle of the line, as a divider after a title does.
  second: 'ir:items-center ir:*:nth-2:grow',
  third: 'ir:items-center ir:*:nth-3:grow',
  last: 'ir:items-center ir:*:last:grow',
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
 * Props: `spread`, `grow`, `narrow`, `gap`, `padding`, `paddinginline`, `paddingblock`. Slot: `items` (its children).
 *
 * The row is a size container, so it takes the width its parent gives it (`w-full`). Without that it would measure zero inside another row or a centred stack.
 * Below Tailwind's `sm` container size (24rem) a row with `narrow` set to `stack` gives every item a full line. With `wrap` the items keep
 * their own width and wrap onto as few lines as they fit. Left out, a row with `grow` set to `first` stacks and any other row wraps. At or above it the items sit on
 * one line. Screen size plays no part.
 */
export class IrRow extends IrBlock {
  static readonly observedAttributes = ['spread', 'grow', 'narrow', 'gap', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare spread: string;
  declare grow: string;
  declare narrow: string;
  declare gap: string;

  protected override update(): void {
    const spread = this.choice('spread', SPREADS, 'start');
    const grow = this.choice('grow', GROWS, 'none');
    // Items that grow (a field and its button) stack on a narrow row. Independent items, such as links or small buttons, share lines.
    const narrow = this.choice('narrow', NARROWS, grow === 'first' ? 'stack' : 'wrap');
    const gap = this.space(['gap']);
    this.paint(
      `ir:@container ir:flex ir:w-full ir:min-w-0 ir:max-w-full ir:flex-wrap ir:*:min-w-0 ${NARROW_CLASSES[narrow]} ${gap === '' ? NARROW_GAPS[narrow] : gap} ${SPREAD_CLASSES[spread]} ${GROW_CLASSES[grow]} ${this.space(['padding', 'paddinginline', 'paddingblock'])}`,
    );
  }
}

reflect(IrRow);
