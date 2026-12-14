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

const LOOKS = ['none', 'quiet', 'side', 'rail', 'options'] as const;

/**
 * The options look (0055): the stack is a list of choices that opens over the page, as a combobox's does, and every option placed
 * in it is a row. The box has the overlay's edge, surface and motion, a little padding, and scrolls when longer than
 * --list-height-max. Each shown row is full width, words at the start in the body face at the small size, with a soft fill under
 * it when hovered or when it is the active choice. The option draws its own words, the typed part heavier and a tick on the
 * chosen one. Every value is a brand setting.
 */
const OPTION_ROWS = [
  'ir:ir-frame-overlay ir:ir-motion-overlay ir:m-0 ir:overflow-y-auto ir:rounded-ir-card ir:bg-ir-overlay ir:max-h-(--list-height-max) ir:p-ir-1 ir:text-start',
  'ir:[&>ir-option:not([hidden])]:flex ir:[&>ir-option]:min-h-(--row-height) ir:[&>ir-option]:w-full ir:[&>ir-option]:cursor-pointer ir:[&>ir-option]:items-center ir:[&>ir-option]:gap-ir-2',
  'ir:[&>ir-option]:rounded-ir-control ir:[&>ir-option]:px-ir-2 ir:[&>ir-option]:py-ir-1 ir:[&>ir-option]:font-ir-body ir:[&>ir-option]:text-ir-size-small ir:[&>ir-option]:text-ir-ink',
  'ir:[&>ir-option:hover]:bg-ir-highlight ir:[&>ir-option[aria-selected=true]]:bg-ir-highlight',
].join(' ');

const SIDE = 'ir:h-full ir:w-full ir:max-w-(--sidebar-width) ir:p-ir-2 ir:border-e-(length:--rule-width) ir:border-solid ir:border-ir-line ir:[&:has(>[hidden])]:w-fit';

/** A look for what is placed in the stack (0055). With quiet the words are in the muted colour, at normal line height, as a message's longer words are. */
const LOOK_CLASSES: Readonly<Record<(typeof LOOKS)[number], string>> = {
  none: '',
  quiet: 'ir:[&_p]:leading-normal ir:[&_p]:text-ir-muted',
  // A strip down the side of a page, as the sidebar draws it: the brand's sidebar width with a line down its end. While a part in
  // it is hidden, such as its folded navigation, it is only as wide as what still shows. Side then drops the line; rail keeps it.
  side: `${SIDE} ir:[&:has(>[hidden])]:border-e-0`,
  rail: SIDE,
  options: OPTION_ROWS,
};

/** `ir-stack`: places blocks one under another. Props: `gap`, `push`, `align`, `look`, `padding`, `paddinginline`, `paddingblock`. Slot: `items` (its children). */
export class IrStack extends IrBlock {
  static readonly observedAttributes = ['gap', 'push', 'align', 'look', 'padding', 'paddinginline', 'paddingblock'] as const;

  declare gap: string;
  declare push: string;
  declare align: string;
  declare look: string;
  declare padding: string;

  protected override update(): void {
    const named = this.scaleStep('gap', '3');
    const gap = OLD_GAPS[named] ?? named;
    const push = this.choice('push', PUSHES, 'none');
    this.paint(`ir:flex ir:min-w-0 ir:flex-col ir-gap-${gap} ${PUSH_CLASSES[push]} ${ALIGN_CLASSES[this.choice('align', ALIGNS, 'start')]} ${this.space(['padding', 'paddinginline', 'paddingblock'])} ${LOOK_CLASSES[this.choice('look', LOOKS, 'none')]}`);
  }
}

reflect(IrStack);
