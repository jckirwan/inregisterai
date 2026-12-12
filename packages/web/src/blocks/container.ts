import { IrBlock, reflect } from './base.ts';

const SIZES = ['sm', 'md', 'lg', 'xl', '2xl', 'full'] as const;

/** How a container grows toward its widest: in steps at each breakpoint, or filling what it is given. */
const WIDENS = ['step', 'fill'] as const;

/** Tailwind's own breakpoint widths. A container is never wider than the one named. */
const SIZE_CLASSES: Readonly<Record<(typeof SIZES)[number], string>> = {
  sm: 'max-w-(--breakpoint-sm)',
  md: 'max-w-(--breakpoint-md)',
  lg: 'max-w-(--breakpoint-lg)',
  xl: 'max-w-(--breakpoint-xl)',
  '2xl': 'max-w-(--breakpoint-2xl)',
  full: 'max-w-none',
};

/**
 * `ir-container`: holds what is inside to a set width, centred. Prop: `max`. Slot: `body` (its children).
 *
 * It works like Tailwind's `container`: the full width on small screens, then the width of each of Tailwind's breakpoints
 * as the screen passes it, up to `max`. With `full` it is always the full width. With `widen` set to `fill` it does not step:
 * it takes the whole width it is given, up to `max`.
 */
export class IrContainer extends IrBlock {
  static readonly observedAttributes = ['max', 'widen', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare max: string;
  declare widen: string;

  protected override update(): void {
    const max = this.choice('max', SIZES, 'xl');
    const steps = max !== 'full' && this.choice('widen', WIDENS, 'step') === 'step';
    this.paint(`mx-auto block w-full min-w-0 ${steps ? 'container' : ''} ${SIZE_CLASSES[max]} ${this.space(['padding', 'paddinginline', 'paddingblock'])}`);
  }
}

reflect(IrContainer);
