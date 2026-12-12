import { IrBlock, reflect } from './base.ts';

const GAPS = ['small', 'regular', 'large'] as const;
const PUSHES = ['none', 'last-down'] as const;
const ALIGNS = ['start', 'center'] as const;

// Centre puts each block in the middle and centres its words.
const ALIGN_CLASSES: Readonly<Record<(typeof ALIGNS)[number], string>> = {
  start: '',
  center: 'items-center text-center *:max-w-full',
};

const GAP_CLASSES: Readonly<Record<(typeof GAPS)[number], string>> = {
  small: 'gap-ir-2',
  regular: 'gap-ir-3',
  large: 'gap-ir-5',
};

const PUSH_CLASSES: Readonly<Record<(typeof PUSHES)[number], string>> = {
  none: '',
  'last-down': 'ir-push-last grow',
};

/** `ir-stack`: places blocks one under another. Props: `gap`, `push`, `align`. Slot: `items` (its children). */
export class IrStack extends IrBlock {
  static readonly observedAttributes = ['gap', 'push', 'align'] as const;

  declare gap: string;
  declare push: string;
  declare align: string;

  protected override update(): void {
    const gap = this.choice('gap', GAPS, 'regular');
    const push = this.choice('push', PUSHES, 'none');
    this.paint(`flex min-w-0 flex-col ${GAP_CLASSES[gap]} ${PUSH_CLASSES[push]} ${ALIGN_CLASSES[this.choice('align', ALIGNS, 'start')]}`);
  }
}

reflect(IrStack);
