import { IrBlock, reflect } from './base.ts';

const SPREADS = ['start', 'apart'] as const;
const GROWS = ['none', 'first'] as const;

const SPREAD_CLASSES: Readonly<Record<(typeof SPREADS)[number], string>> = {
  start: 'justify-start',
  apart: 'justify-between',
};

const GROW_CLASSES: Readonly<Record<(typeof GROWS)[number], string>> = {
  none: 'items-center',
  first: 'items-end @sm:*:first:grow',
};

const NARROWS = ['stack', 'wrap'] as const;

// What a narrow row does: give every item its own line, or let short items such as links share lines.
const NARROW_CLASSES: Readonly<Record<(typeof NARROWS)[number], string>> = {
  stack: 'gap-ir-3 *:basis-full @sm:*:basis-auto',
  wrap: 'gap-x-ir-4 gap-y-ir-2 *:basis-auto',
};

/**
 * `ir-row`: places blocks side by side when its own box is wide enough, and stacks them when it is not.
 * Props: `spread`, `grow`, `narrow`. Slot: `items` (its children).
 *
 * The row is a size container. Below Tailwind's `sm` container size (24rem) every item takes a full line, unless `narrow`
 * is `wrap`, when the items keep their own width and wrap onto as few lines as they fit. At or above it the items sit on
 * one line. Screen size plays no part.
 */
export class IrRow extends IrBlock {
  static readonly observedAttributes = ['spread', 'grow', 'narrow'] as const;

  declare spread: string;
  declare grow: string;
  declare narrow: string;

  protected override update(): void {
    const spread = this.choice('spread', SPREADS, 'start');
    const grow = this.choice('grow', GROWS, 'none');
    const narrow = this.choice('narrow', NARROWS, 'stack');
    this.paint(
      `@container flex min-w-0 flex-wrap *:min-w-0 ${NARROW_CLASSES[narrow]} ${SPREAD_CLASSES[spread]} ${GROW_CLASSES[grow]}`,
    );
  }
}

reflect(IrRow);
