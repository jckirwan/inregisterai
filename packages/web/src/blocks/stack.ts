import { IrBlock, reflect } from './base.ts';

/** The old names of a gap, until the check refuses them (0024). They mean steps 2, 3 and 5 of the space scale. */
const OLD_GAPS: Readonly<Record<string, string>> = { small: '2', regular: '3', large: '5' };
const PUSHES = ['none', 'last-down'] as const;
const ALIGNS = ['start', 'center'] as const;

// Centre puts each block in the middle and centres its words.
const ALIGN_CLASSES: Readonly<Record<(typeof ALIGNS)[number], string>> = {
  start: '',
  center: 'ir:items-center ir:text-center ir:*:max-w-full',
};

const PUSH_CLASSES: Readonly<Record<(typeof PUSHES)[number], string>> = {
  none: '',
  'last-down': 'ir:ir-push-last ir:grow',
};

/** `ir-stack`: places blocks one under another. Props: `gap`, `push`, `align`, `padding`, `paddinginline`, `paddingblock`. Slot: `items` (its children). */
export class IrStack extends IrBlock {
  static readonly observedAttributes = ['gap', 'push', 'align', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare gap: string;
  declare push: string;
  declare align: string;
  declare padding: string;

  protected override update(): void {
    const named = this.scaleStep('gap', '3');
    const gap = OLD_GAPS[named] ?? named;
    const push = this.choice('push', PUSHES, 'none');
    this.paint(`ir:flex ir:min-w-0 ir:flex-col ir-gap-${gap} ${PUSH_CLASSES[push]} ${ALIGN_CLASSES[this.choice('align', ALIGNS, 'start')]} ${this.space(['padding', 'paddinginline', 'paddingblock'])}`);
  }
}

reflect(IrStack);
