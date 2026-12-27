import { ownValue } from '../own.ts';
import { IrBlock, reflect } from './base.ts';
import { FILLED_SWAPS, SCRIM_SWAPS, washSwaps } from './filled.ts';
import { placeByScreen } from './place.ts';
import { paintSurface } from './panel.ts';

/** The old names of a gap, until the check refuses them (0024). They mean steps 2, 3 and 5 of the space scale. */
const OLD_GAPS: Readonly<Record<string, string>> = { small: '2', regular: '3', large: '5' };
const PUSHES = ['none', 'last-down'] as const;
const ALIGNS = ['start', 'center'] as const;
const HEIGHTS = ['auto', 'screen', 'stays'] as const;
const HEIGHT_CLASSES: Readonly<Record<(typeof HEIGHTS)[number], string>> = { auto: '', screen: 'ir:min-h-dvh', stays: 'ir:ir-stays' };

// Centre puts each block in the middle and centres its words.
const ALIGN_CLASSES: Readonly<Record<(typeof ALIGNS)[number], string>> = {
  start: '',
  center: 'ir:items-center ir:text-center ir:*:max-w-full',
};

/** What each value means at a later screen size (0102): start is how a stack is with no align, its blocks its whole width. */
const PLACE_VALUES = { items: { start: 'normal', center: 'center' }, text: { start: 'start', center: 'center' } } as const;

const PUSH_CLASSES: Readonly<Record<(typeof PUSHES)[number], string>> = {
  none: '',
  'last-down': 'ir:ir-push-last ir:grow',
};

const LOOKS = ['none', 'quiet', 'side', 'rail', 'menu', 'options', 'notices', 'sections', 'label-resting', 'label-raised'] as const;

/**
 * The notices look (0055): the stack holds short notes, such as a toast's, fixed in the bottom corner at the reading end of the
 * screen, in the product's toast layer above the page and its bars. It is as wide as the brand's overlay width, never wider than the
 * screen less room on each side, and above a bar at the bottom. It takes no presses itself, so the page under its empty room stays
 * reachable; what is placed in it does. Every value is a brand setting.
 */
const NOTICES = 'ir:fixed ir:ir-layer-toast ir:end-(--notice-inset) ir:bottom-[calc(var(--ir-bar-bottom,0px)+var(--notice-inset))] ir:w-[min(var(--notice-width),calc(100vw-var(--space-4)*2))] ir:pointer-events-none ir:*:pointer-events-auto ir:[&>*]:w-full ir:[&>*]:max-w-none';

/**
 * The menu look (0055): every button placed in the stack is drawn as a row of a list, as a menu's items are, not as a brand button.
 * Full width, words at the start in the body face at the brand's menu row size (the small size unless it sets one), a soft fill under it when hovered or focused, and the keyboard
 * ring drawn inside it so a list that scrolls never clips it. Each rule is marked important, so it wins over the button's own look
 * and its emphasis. The stack is at least as wide as the brand's --menu-list-width-min, the menu width unless it says another (marked important too, so the stack's own min-w-0 does not undo it, issue 151), and scrolls when longer than --list-height-max.
 * Every value is a brand setting.
 */
const MENU_ROWS = [
  'ir:min-w-(--menu-list-width-min)! ir:max-h-(--list-height-max) ir:overflow-y-auto ir:text-start',
  'ir:[&_ir-button]:block! ir:[&_button]:ir-focus-inset ir:[&_button]:flex! ir:[&_button]:min-h-(--row-height)! ir:[&_button]:w-full! ir:[&_button]:cursor-pointer! ir:[&_button]:items-center! ir:[&_button]:justify-start! ir:[&_button]:gap-ir-2!',
  'ir:[&_button]:rounded-ir-control! ir:[&_button]:border-0! ir:[&_button]:bg-transparent! ir:[&_button]:px-(--row-padding-inline)! ir:[&_button]:py-ir-1! ir:[&_button]:text-start! ir:[&_button]:font-ir-body! ir:[&_button]:text-(length:--menu-row-size)! ir:[&_button]:leading-(--body-leading,inherit)!',
  'ir:[&_button]:font-normal! ir:[&_button]:normal-case! ir:[&_button]:tracking-normal! ir:[&_button]:text-ir-ink! ir:[&_button]:no-underline! ir:[&_button]:shadow-none!',
  'ir:[&_button:hover]:bg-ir-highlight! ir:[&_button:focus-visible]:bg-ir-highlight!',
].join(' ');

/**
 * The options look (0055): the stack is a list of choices that opens over the page, as a combobox's does, and every option placed
 * in it is a row. The box has the overlay's edge, surface and motion, a little padding, and scrolls when longer than
 * --list-height-max. Each shown row is full width, words at the start in the body face at the small size, with a soft fill under
 * it when hovered or when it is the active choice. The option draws its own words, the typed part heavier and a tick on the
 * chosen one. Every value is a brand setting.
 */
const OPTION_ROWS = [
  'ir:ir-frame-overlay ir:ir-motion-overlay ir:m-0 ir:overflow-y-auto ir:rounded-ir-card ir:bg-ir-overlay ir:max-h-(--list-height-max) ir:p-ir-1 ir:text-start',
  'ir:[&_ir-option:not([hidden])]:flex ir:[&_ir-option]:min-h-(--row-height) ir:[&_ir-option]:w-full ir:[&_ir-option]:cursor-pointer ir:[&_ir-option]:items-center ir:[&_ir-option]:gap-ir-2',
  'ir:[&_ir-option]:rounded-ir-control ir:[&_ir-option]:px-ir-2 ir:[&_ir-option]:py-ir-1 ir:[&_ir-option]:font-ir-body ir:[&_ir-option]:text-ir-size-small ir:[&_ir-option]:text-ir-ink',
  'ir:[&_ir-option:hover]:bg-ir-highlight ir:[&_ir-option[aria-selected=true]]:bg-ir-highlight',
  // A named group of options: its rows stand as close as the rest, and words placed in it line up with them as its title.
  'ir:[&>ir-option-group]:gap-0 ir:[&>ir-option-group>ir-text]:px-ir-2 ir:[&>ir-option-group>ir-text]:py-ir-1',
].join(' ');

/**
 * The sections look (issue 296): the stack is a run of a page's sections. The room between them is the brand's --section-gap, and
 * the room after a heading placed straight in it is the brand's --section-heading-gap, so a heading sits with what it names.
 * The flex gap is the section gap; after a heading a margin takes back the difference. Every value is a brand setting.
 */
const SECTIONS = 'ir:gap-(--section-gap) ir:[&>ir-heading+*]:mt-[calc(var(--section-heading-gap)-var(--section-gap))]';

/**
 * The two label looks (0055): the first thing placed is a name drawn over the box of the control after it, as a label inside
 * a text field is. Resting, it stands where the control's words are and they are not seen, though they are still read; raised,
 * it sits on the control's edge. The name takes no press. Every value is a brand setting.
 */
const NAMED = 'ir:relative ir:[&>ir-text:first-child]:absolute ir:[&>ir-text:first-child]:z-10 ir:[&>ir-text:first-child]:pointer-events-none ir:[&>ir-text:first-child]:start-(--field-padding-inline) ir:[&>ir-text:first-child]:ms-(--field-border-width) ir:[&>ir-text:first-child]:-translate-y-1/2 ir:[&>ir-text:first-child]:origin-left ir:[&>ir-text:first-child>*]:text-ir-size-body!';
const RESTING = `${NAMED} ir:[&>ir-text:first-child]:top-[calc(var(--field-height)/2)] ir:[&>ir-text:first-child>*]:text-ir-muted! ir:[&>ir-button>button>span:first-child]:opacity-0`;
const RAISED = `${NAMED} ir:[&>ir-text:first-child]:top-0 ir:[&>ir-text:first-child]:scale-75 ir-labels-on-edge ir:[&>ir-text:first-child]:px-ir-1`;

/**
 * The page being shown in a rail, as the open side bar draws it (a `region` with look side): the brand's current fill, words and
 * mark. A link's own current look is muted words, which on an icon alone reads as faded.
 */
const RAIL_CURRENT = 'ir:[&_a]:rounded-ir-control ir:[&_a[aria-current=page]]:ir-nav-current';

// Its width is the sidebar's, not a share of its place, so a column or a row that holds it is that wide too.
const SIDE = 'ir:h-full ir:w-(--sidebar-width) ir:max-w-full ir:[ir-row>&]:shrink-0 ir:p-ir-2 ir:border-e-(length:--rule-width) ir:border-solid ir:border-ir-line ir:[&:has(>[hidden])]:w-fit';

/** A look for what is placed in the stack (0055). With quiet the words are in the muted colour, at normal line height, as a message's longer words are. */
const LOOK_CLASSES: Readonly<Record<(typeof LOOKS)[number], string>> = {
  none: '',
  quiet: 'ir:ir-quiet-words',
  // A strip down the side of a page, as the sidebar draws it: the brand's sidebar width with a line down its end. While a part in
  // it is hidden, such as its folded navigation, it is only as wide as what still shows. Side then drops the line; rail keeps it.
  // A rail is also that narrow while each of its links shows only its icon.
  side: `${SIDE} ir:[&:has(>[hidden])]:border-e-0`,
  rail: `${SIDE} ${RAIL_CURRENT} ir:[&:has(ir-link[iconalone=true]):not(:has(ir-link:not([iconalone=true])))]:w-fit`,
  menu: MENU_ROWS,
  options: OPTION_ROWS,
  notices: NOTICES,
  sections: SECTIONS,
  'label-resting': RESTING,
  'label-raised': RAISED,
};

/** `ir-stack`: places blocks one under another. Props: `gap`, `push`, `align`, `look`, `edge`, `height`, `padding`, `paddinginline`, `paddingblock`, `paddingstart`, `paddingend`, `wash`, `washwords`, `round`, `shadow`, `surface`. Slot: `items` (its children). */
export class IrStack extends IrBlock {
  static readonly observedAttributes = ['gap', 'push', 'align', 'look', 'edge', 'height', 'padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend', 'wash', 'washwords', 'round', 'shadow', 'surface'] as const;

  declare gap: string;
  declare push: string;
  declare align: string;
  declare look: string;
  declare washwords: string;
  declare padding: string;

  protected override update(): void {
    const named = this.scaleStep('gap', '3');
    const gap = ownValue(OLD_GAPS, named) ?? named;
    const push = this.choice('push', PUSHES, 'none');
    const look = this.choice('look', LOOKS, 'none');
    const wash = this.scaleStep('wash', '');
    // A clear wash has no fill for words or a field to be drawn on, so it has nothing to hand them.
    const asked = wash === 'solid' || (this.flag('washwords') && wash !== '' && wash !== 'clear');
    const swapped = wash === 'action' ? FILLED_SWAPS : wash === 'scrim' ? SCRIM_SWAPS : asked ? washSwaps(wash) : undefined;
    const surface = this.scaleStep('surface', '');
    // The step is a variable that does not pass down, so what the stack holds keeps its own shadow.
    const shadow = this.space(['shadow']);
    // The side looks are as tall as their column, which would win over the height of a column that stays.
    const height = this.choice('height', HEIGHTS, 'auto');
    const align = placeByScreen(this, 'align', ALIGNS, PLACE_VALUES);
    // Blocks that sit in the middle at any screen size are held to the stack's width. Start at the smallest says so when a later size differs.
    const centred = align.first === 'center' || (this.getAttribute('align') ?? '').includes('center');
    const aligned = `${ALIGN_CLASSES[align.first ?? 'start']} ${align.stepped ? `${align.first === 'start' ? 'ir:text-start' : ''} ${centred ? 'ir:*:max-w-full' : ''} ${align.classes}` : ''}`;
    // The sections look takes its room from the brand's rhythm, not a step.
    this.paint(`ir:flex ir:min-w-0 ir:flex-col ${look === 'sections' ? '' : this.perScreen('gap') || `ir-gap-${gap}`} ${PUSH_CLASSES[push]} ${aligned} ${this.space(['padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend'])} ${this.looks(['wash', 'round'])} ${shadow === '' ? '' : `ir:[box-shadow:var(--ir-shadow)] ${shadow}`} ${height === 'stays' ? LOOK_CLASSES[look].replace('ir:h-full ', '') : LOOK_CLASSES[look]} ${HEIGHT_CLASSES[height]} ${this.choice('edge', ['line', 'none'] as const, 'line') === 'none' ? 'ir:border-e-0' : ''} ${swapped !== undefined || surface === 'inverse' ? 'ir:[print-color-adjust:exact]' : ''} ${surface === '' ? '' : `ir:text-ir-ink ${surface === 'inverse' ? 'ir:bg-ir-surface' : `ir-surface-${surface}`}`}`);
    // A wash of the action colour or a scrim is dark or strong, so what is in it takes the colours that read on it (0090, 0107).
    // Taken away only where they were given: a long table draws thousands of stacks, and nearly none is filled.
    if (swapped !== undefined) for (const [name, value] of Object.entries(swapped)) this.style.setProperty(name, value);
    else if (this.style.getPropertyValue('--ir-area-ring') !== '') for (const name of Object.keys(FILLED_SWAPS)) this.style.removeProperty(name);
    // A surface of its own swaps after the wash, which takes its colours off. Taken away only where one was given.
    if (surface !== '' || this.style.getPropertyValue('--ir-page-surface') !== '') paintSurface(this, this, surface, '');
  }
}

reflect(IrStack);
