import { inline } from './inline.ts';
import { IrBlock, reflect } from './base.ts';

const SIZES = ['sm', 'md', 'lg', 'xl', '2xl', 'full'] as const;

/** How a container grows toward its widest: in steps at each breakpoint, or filling what it is given. */
const WIDENS = ['step', 'fill'] as const;

/** Tailwind's own breakpoint widths. A container is never wider than the one named. */
const SIZE_CLASSES: Readonly<Record<(typeof SIZES)[number], string>> = {
  sm: 'ir:max-w-(--ir-breakpoint-sm)',
  md: 'ir:max-w-(--ir-breakpoint-md)',
  lg: 'ir:max-w-(--ir-breakpoint-lg)',
  xl: 'ir:max-w-(--ir-breakpoint-xl)',
  '2xl': 'ir:max-w-(--ir-breakpoint-2xl)',
  full: 'ir:max-w-none',
};

/**
 * `ir-container`: holds what is inside to a set width, centred. Props: `max`, `widen`, `frame`, `breakout`, `padding`, `paddinginline`,
 * `paddingblock`. Slot: `body` (its children).
 *
 * It works like Tailwind's `container`: the full width on small screens, then the width of each of Tailwind's breakpoints
 * as the screen passes it, up to `max`. With `full` it is always the full width. With `widen` set to `fill` it does not step:
 * it takes the whole width it is given, up to `max`.
 *
 * With `frame`, a step of the brand's frame scale, it takes the whole width it is given up to that step, so a page's column can
 * be the width a design measures. `frame` fights `max` and `widen` set to `step`, so the check refuses them together (IR136).
 * The padding settings take a step, or a step per screen such as `"5 lg:6"` (0040).
 */
export class IrContainer extends IrBlock {
  static readonly observedAttributes = ['max', 'widen', 'frame', 'padding', 'paddinginline', 'paddingblock', 'breakout'] as const;

  declare max: string;
  declare widen: string;
  declare frame: string;

  protected override update(): void {
    const padding = this.space(['padding', 'paddinginline', 'paddingblock']);
    const frame = this.scaleStep('frame', '');
    if (frame !== '') {
      inline(this, { 'inline-size': '' });
      this.paint(`ir:mx-auto ir:block ir:w-full ir:min-w-0 ir-frame-${frame} ${padding}`);
      return;
    }
    const max = this.choice('max', SIZES, 'xl');
    const steps = max !== 'full' && this.choice('widen', WIDENS, 'step') === 'step';
    // With breakout the container is the whole width and holds each block to `max` itself, but for a stack with look breakout (0208).
    const breakout = this.flag('breakout') && max !== 'full';
    inline(this, { '--ir-main': breakout ? `var(--ir-breakpoint-${max})` : '' });
    if (breakout) {
      inline(this, { 'inline-size': '' });
      this.paint(`ir:block ir:w-full ir:min-w-0 ir:ir-breakout ${padding}`);
      return;
    }
    // The container utility jumps at every breakpoint, so its width stops it at the one `max` names.
    // Said as `inline-size`, the width first: a server's document keeps that and drops the same words as `width`.
    inline(this, { 'inline-size': steps ? `min(var(--ir-breakpoint-${max}), 100%)` : '' });
    this.paint(`ir:mx-auto ir:block ir:w-full ir:min-w-0 ${steps ? 'ir:container' : SIZE_CLASSES[max]} ${padding}`);
  }
}

reflect(IrContainer);
