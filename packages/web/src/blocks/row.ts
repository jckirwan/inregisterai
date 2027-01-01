import { holdBox } from './inline.ts';
import { IrBlock, reflect } from './base.ts';
import { drawBetween, LINES_BETWEEN } from './between.ts';
import { placeByScreen } from './place.ts';

const SPREADS = ['start', 'center', 'end', 'apart', 'around', 'evenly'] as const;
const GROWS = ['none', 'first', 'second', 'third', 'last', 'ends', 'all'] as const;
const PUSHES = ['none', 'last-end'] as const;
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
  // The first and the last share the room, as two lines either side of a few words.
  ends: { grow: 'ir:*:first:grow ir:*:last:grow', align: 'ir:items-center' },
  // Each takes its own width and an equal share of the room left over (0208).
  all: { grow: 'ir:*:grow', align: 'ir:items-center' },
};

const ALIGN_CLASSES: Readonly<Record<(typeof ALIGNS)[number], string>> = {
  start: 'ir:items-start',
  center: 'ir:items-center',
  end: 'ir:items-end',
  baseline: 'ir:items-baseline',
  stretch: 'ir:items-stretch',
};

/** Which way the items run: along the line, or down it, one under another (0228). The written order is never turned round. */
const DIRECTIONS = ['along', 'down'] as const;
const DIRECTION_VALUES: Readonly<Record<(typeof DIRECTIONS)[number], string>> = { along: 'row', down: 'column' };
const DOWN_ITEMS: Readonly<Record<(typeof DIRECTIONS)[number], string>> = { along: 'center', down: 'stretch' };

/** What each value means at a later screen size (0102). */
const JUSTIFY_VALUES: Readonly<Record<(typeof SPREADS)[number], string>> = { start: 'flex-start', center: 'center', end: 'flex-end', apart: 'space-between', around: 'space-around', evenly: 'space-evenly' };
const ITEMS_VALUES: Readonly<Record<(typeof ALIGNS)[number], string>> = { start: 'flex-start', center: 'center', end: 'flex-end', baseline: 'baseline', stretch: 'stretch' };

/** Chrome reads an `align` attribute on any element as the old one of HTML, which lines up the words inside too. The row's is only for its items. */
const WORDS_AS_THEY_ARE = 'ir:[text-align:inherit]';

const LOOKS = ['none', 'brand', 'segments', 'tabs', 'pills', 'track', 'cards', 'outline', 'bar', 'joined', 'field', 'steps'] as const;

/** The looks that draw a set of tabs. */
const TABBED: readonly string[] = ['tabs', 'pills', 'track', 'cards', 'outline'];

/**
 * The `bar` look: a bar of menus side by side, as an editor's File, Edit and View, held in one edge. The bar's own room is
 * `--bar-padding` and the gap between two menus `--bar-gap`; its corners are `--bar-radius`. The button of each menu is as tall
 * as `--bar-item-height`, with `--bar-item-padding-inline` of room, corners of `--bar-item-radius` and words of `--bar-item-weight`.
 */
const BAR =
  'ir:items-center ir:rounded-(--bar-radius) ir:border-(length:--rule-width) ir:border-solid ir:border-ir-line ir:p-(--bar-padding) ir:[&>ir-button>button]:min-h-(--bar-item-height) ir:[&>ir-button>button]:rounded-(--bar-item-radius) ir:[&>ir-button>button]:px-(--bar-item-padding-inline) ir:[&>ir-button>button]:py-0 ir:[&>ir-button>button]:font-(weight:--bar-item-weight)';

/**
 * A look for what is placed in the row (0055). With brand it holds a site's name and mark: the words in the heading face,
 * semibold, in the ink colour, and a link in it is not underlined. Every value is a brand setting.
 */
const LOOK_CLASSES: Readonly<Record<(typeof LOOKS)[number], string>> = {
  none: '',
  brand: 'ir:font-ir-heading ir:text-ir-size-body ir:font-semibold ir:text-ir-ink ir:[&_a]:font-semibold ir:[&_a]:text-ir-ink ir:[&_a]:no-underline',
  // Segments, tabs and pills have a layout of their own (see SEGMENTS and TAB_LOOKS), so they add nothing to the row's.
  segments: '',
  tabs: '',
  pills: '',
  track: '',
  cards: '',
  outline: '',
  // One field's edge round what is in it; the stylesheet takes the edges of the buttons inside.
  field: 'ir:ir-frame-field ir:min-h-ir-field ir:rounded-ir-control ir:bg-ir-field-surface',
  bar: BAR,
  joined: '',
  steps: '',
};

/**
 * The `tabs` and `pills` looks (0055, issue 174): the row of a set of tabs, its buttons drawn as quiet tabs, muted until hovered,
 * whatever their own emphasis. The room to each side of a tab's words is the brand's third space, or the `tabpadding` step
 * (`--ir-tab-padding`). A tab takes no case or letter spacing from the brand's buttons, only from its own `case` and `tracking`, whose step classes are outside the layers and so win.
 * The chosen tab (`aria-selected`, set by `select-one`) is darker and heavier (the brand's `--tab-weight-selected`), so it never rests on colour.
 */
const TAB =
  'ir:[&_button]:normal-case ir:[&_:where(button)]:tracking-normal ir:[&_button]:inline-flex ir:[&_button]:w-auto ir:[&_button]:min-h-(--tab-height) ir:[&_button]:cursor-pointer ir:[&_button]:items-center ir:[&_button]:justify-center ir:[&_button]:gap-ir-2 ir:[&_button]:border-0 ir:[&_button]:bg-transparent ir:[&_button]:shadow-none ir:[&_button]:py-(--tab-padding-block) ir:[&_button]:leading-(--tab-leading,inherit) ir:[&_button]:px-[var(--ir-tab-padding,var(--tab-padding-inline))] ir:[&_button]:font-(weight:--tab-weight) ir:[&_button]:text-ir-muted ir:[&_button]:no-underline ir:[&_button]:ir-focus-inset ir:[&_button]:ir-motion-colour ir:[&_button:hover]:text-ir-ink ir:[&_button:focus-visible]:text-ir-ink ir:[&_button[aria-selected=true]]:font-(weight:--tab-weight-selected) ir:[&_button[aria-selected=true]]:text-(--tab-selected-text) ir:[&_button[aria-selected=true]]:ir-tab-chosen';

/** Tabs: one row on a thin rule, the chosen one with a bar in the action colour over the rule. */
const TABS_UNDERLINE =
  "ir:border-b-(length:--tab-rail-width,var(--rule-width)) ir:border-solid ir:border-ir-line ir:[&_button]:rounded-none ir:[&_button[aria-selected=true]]:after:pointer-events-none ir:[&_button[aria-selected=true]]:after:absolute ir:[&_button[aria-selected=true]]:after:inset-x-0 ir:[&_button[aria-selected=true]]:after:bottom-(--tab-bar-offset) ir:[&_button[aria-selected=true]]:after:h-[max(2px,var(--ir-tab-bar,var(--rule-width)))] ir:[&_button[aria-selected=true]]:after:bg-ir-action ir:[&_button[aria-selected=true]]:after:content-['']";

/** Pills: no rule. Each tab is a rounded shape in the control radius, the chosen one filled with the highlight surface. */
const TABS_PILL = 'ir:[&_button]:rounded-ir-control ir:[--ir-tab-fill:var(--highlight-surface)]';

/** Track: the tabs sit in one muted rounded track, the chosen one lifted onto the surface with the low shadow, as a segmented control is drawn. */
const TABS_TRACK =
  'ir:w-fit ir:rounded-ir-control ir:bg-ir-highlight ir:p-[3px] ir:[&_button]:rounded-ir-control ir:[--ir-tab-fill:var(--color-surface)] ir:[&_button[aria-selected=true]]:shadow-(--shadow-low)';

const TAB_LOOKS: Readonly<Record<'tabs' | 'pills' | 'track' | 'cards' | 'outline', string>> = {
  tabs: TABS_UNDERLINE,
  pills: TABS_PILL,
  track: TABS_TRACK,
  cards: 'ir:ir-tabs-cards!',
  outline: 'ir:ir-tabs-outline!',
};

const OVERFLOWS = ['wrap', 'scroll'] as const;

/**
 * What a row of tabs does when they do not fit on one line. Wrap puts them on a second line. Scroll keeps one line that scrolls
 * sideways, each tab as wide as its words; a scrolling box clips what lies outside it, so the chosen tab's bar sits just inside
 * the row. `select-one` brings the chosen tab into view.
 */
const OVERFLOW_CLASSES: Readonly<Record<(typeof OVERFLOWS)[number], string>> = {
  wrap: 'ir:flex-wrap',
  scroll:
    'ir:flex-nowrap ir:overflow-x-auto ir:overscroll-x-contain ir:[scrollbar-width:thin] ir:[scrollbar-color:var(--color-muted)_transparent] ir:[&>*]:shrink-0 ir:[&_button]:whitespace-nowrap ir:[&_button[aria-selected=true]]:after:bottom-0',
};

/**
 * The `segments` look (0055): radios drawn as joined segments, one choice of a few, as `segmented` draws them. One line as
 * wide as what it holds, inside one edge, a rule between two segments. Each radio keeps its real input, hidden to the eye and
 * not to a screen reader or the Tab key. The picked segment has a thick inside edge and heavier words, so it does not rest on
 * colour. Toggle buttons, as toggle-group places them, are joined the same way, the pressed one marked as the picked one is
 * (issue 227). Anything else placed in it is not shown. Drawn by `ir-segments` in the stylesheet, from brand settings.
 */
const SEGMENTS = 'ir:min-w-0 ir:max-w-full ir:ir-segments ir:[&>:not(ir-radio,ir-toggle-button,ir-button,[data-ir-reason])]:hidden!';

/** A short line between two items of a row, about as tall as the words beside it. It never grows with them. */
const BETWEEN: Readonly<Record<(typeof LINES_BETWEEN)[number], string>> = {
  solid: 'ir:ir-between-down',
  dashed: 'ir:ir-between-down ir:border-dashed!',
  dotted: 'ir:ir-between-down ir:border-dotted!',
};

const NARROWS = ['stack', 'wrap', 'keep'] as const;

// What a narrow row does: give every item its own line, or let short items such as links share lines.
const NARROW_CLASSES: Readonly<Record<(typeof NARROWS)[number], string>> = {
  stack: 'ir:*:basis-full ir:@sm:*:basis-auto ir:flex-wrap',
  wrap: 'ir:*:basis-auto ir:flex-wrap',
  // Keep: one line however narrow, as a symbol beside a message; the growing item shrinks to fit (0055).
  keep: 'ir:*:basis-auto ir:flex-nowrap',
};

// The row's own spacing, used unless a page names a gap step.
const NARROW_GAPS: Readonly<Record<(typeof NARROWS)[number], string>> = {
  stack: 'ir:gap-ir-3',
  wrap: 'ir:gap-x-ir-4 ir:gap-y-ir-2',
  keep: 'ir:gap-ir-3',
};

/**
 * `ir-row`: places blocks side by side when its own box is wide enough, and stacks them when it is not.
 * Props: `spread`, `align`, `grow`, `push`, `narrow`, `gap`, `overlap`, `gapinline`, `gapblock`, `fit`, `look`, `padding`, `paddinginline`, `paddingblock`, `tap`, `density`, `overflow`, `numbers`, `tabpadding`, `numbergap`, `numbertone`. Slot: `items` (its children).
 *
 * `spread` says where the items sit along the row and how the room left over is shared (start, center, end, apart, around,
 * evenly). `align` says how they line up across it; left out, it follows `grow`. `spread` and a growing item fight, because
 * the item takes the room spread would share out, so the check refuses the two together (IR136).
 *
 * `push: last-end` sets the last item at the end of the line it is on, with no empty block to push it (issue 369).
 *
 * The row is a size container, so it takes the width its parent gives it (`w-full`). Without that it would measure zero inside another row or a centred stack.
 * With `fit` it is as wide as what it holds instead, and is no size container (0055): a group inside a row, such
 * as a bar's actions beside its menu button. `look` gives a look to what is placed in it (0055): `brand`, a site's name and mark;
 * `segments`, radios as joined segments; `bar`, a bar of menus held in one edge. `tap` and `density` are steps for every control in it: the least size a person
 * presses, and how tall a control is drawn.
 * Below Tailwind's `sm` container size (24rem) a row with `narrow` set to `stack` gives every item a full line. With `wrap` the items keep
 * their own width and wrap onto as few lines as they fit. With `keep` they stay on one line, the growing one shrinking. Left out, a row with `grow` set to `first` stacks and any other row wraps. At or above it the items sit on
 * one line. Screen size plays no part.
 */
export class IrRow extends IrBlock {
  static readonly observedAttributes = ['react', 'spread', 'align', 'direction', 'grow', 'push', 'narrow', 'gap', 'overlap', 'gapinline', 'gapblock', 'fit', 'look', 'padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend', 'tap', 'density', 'overflow', 'numbers', 'tabpadding', 'numbergap', 'numbertone', 'upright', 'equal', 'raised', 'boxwidth', 'boxheight', 'dividers', 'markerfill', 'bartone', 'barside', 'chosentone', 'disabled', 'reason', 'shown', 'tabweight', 'chosenweight', 'barthickness', 'railthickness'] as const;

  declare spread: string;
  declare align: string;
  declare grow: string;
  declare push: string;
  declare narrow: string;
  declare gap: string;
  declare overlap: string;
  declare fit: string;
  declare look: string;
  declare tap: string;
  declare density: string;
  declare overflow: string;
  declare numbers: string;
  declare tabpadding: string;
  declare numbergap: string;
  declare numbertone: string;

  #later = false;
  /** How many controls the density step was last drawn on, so the row draws once more only when that changes. */
  #dressed = -1;

  /**
   * A density step is drawn on each control in the row, and a control a block draws arrives a moment after the block. So the
   * row draws once more on the next turn when the controls it holds have changed since it last drew the step on them.
   */
  #again(): void {
    if ((this.getAttribute('density') ?? '') === '' || this.#later) return;
    this.#later = true;
    queueMicrotask(() => {
      this.#later = false;
      const count = this.querySelectorAll('button, input, select, textarea').length;
      if (count === this.#dressed || !this.isConnected) return;
      this.#dressed = count;
      // Drawn again as if the density step were just given, since a value given again is no change (issue 184).
      this.attributeChangedCallback('density', null, this.getAttribute('density'));
    });
  }

  #waited = false;

  /** A group that is off is dressed again once the blocks in it are drawn, so each of their controls says it is off. */
  #reachIn(): void {
    if (this.#waited || !this.flag('disabled')) return;
    this.#waited = true;
    queueMicrotask(() => this.redraw());
  }

  protected override update(): void {
    // A focus ring round the whole box while something in it has focus, as on a card.
    this.classList.toggle('ir:ir-card-ring', this.getAttribute('react') === 'ring');
    this.#draw();
    holdBox(this, this.space(['boxwidth']), this.space(['boxheight']));
  }

  #draw(): void {
    this.#reachIn();
    this.#again();
    const dividers = (): void => {
      const look = this.getAttribute('look') ?? '';
      const line = look === '' || look === 'none' || look === 'joined' ? this.choice('dividers', ['', ...LINES_BETWEEN] as const, '') : '';
      drawBetween(this, line, line === '' ? '' : BETWEEN[line]);
    };
    dividers();
    this.watchChildren(() => {
      dividers();
      this.#again();
    });
    const spread = placeByScreen(this, 'spread', SPREADS, { justify: JUSTIFY_VALUES });
    const grow = this.choice('grow', GROWS, 'none');
    const align = placeByScreen(this, 'align', ALIGNS, { items: ITEMS_VALUES });
    // Which way the items run, by screen size too (0228). A row that names no `align` stretches them while they run down.
    const flow = placeByScreen(this, 'direction', DIRECTIONS, { flow: DIRECTION_VALUES, ...(align.first === undefined ? { items: DOWN_ITEMS } : {}) });
    const down = flow.first === 'down' ? 'ir:flex-col' : '';
    // Items that grow (a field and its button) stack on a narrow row. Independent items, such as links or small buttons, share lines.
    const narrow = this.choice('narrow', NARROWS, grow === 'first' ? 'stack' : 'wrap');
    const gap = this.space(['gap']);
    // One direction apart from the other (issue 355). It beats `gap` and the row's own room.
    const each = this.space(['gapinline', 'gapblock']);
    // A first item grows from `sm` up, since a narrow row stacks. One that stays on one line has room to give at every width.
    const growing = grow === 'first' && narrow === 'keep' ? { ...GROW_CLASSES.first, grow: 'ir:*:first:grow' } : GROW_CLASSES[grow];
    const look = this.choice('look', LOOKS, 'none');
    if (look === 'segments') {
      const chosen = this.scaleStep('chosentone', '');
      this.paint(`${SEGMENTS} ${chosen === '' ? '' : `ir-ticktone-${chosen} ir:ir-chosen-toned`} ${this.getAttribute('markerfill') === 'surface' ? 'ir:ir-segments-surface' : ''} ${this.flag('raised') ? 'ir:ir-segments-raised' : ''} ${this.flag('upright') ? 'ir:ir-segments-upright' : ''} ${this.flag('equal') ? 'ir:ir-equal!' : ''}`);
      return;
    }
    if (TABBED.includes(look)) {
      // Numbered tabs show 01, 02, 03 before their words, drawn by the stylesheet, so the row holds no words of its own.
      const numbered = this.flag('numbers');
      // The bar in a tone: the class points the action colour at it, for the bar and nothing else that reads words.
      const bar = this.scaleStep('bartone', '');
      const side = this.getAttribute('barside');
      const barred = `${bar === '' ? '' : `ir-ticktone-${bar}`} ${side === 'start' ? 'ir:ir-tabs-bar-start!' : side === 'end' ? 'ir:ir-tabs-bar-end!' : ''} ${this.hasAttribute('spread') ? `${SPREAD_CLASSES[spread.first ?? 'start']} ${spread.classes}` : ''}`;
      this.paint(
        `ir:flex ir:min-w-0 ir:max-w-full ${TAB} ${TAB_LOOKS[look as keyof typeof TAB_LOOKS]} ${this.flag('upright') ? 'ir:ir-tabs-upright!' : ''} ${this.flag('equal') ? 'ir:ir-equal!' : ''} ${OVERFLOW_CLASSES[this.choice('overflow', OVERFLOWS, 'wrap')]} ${numbered ? 'ir:ir-tabs-numbered' : ''} ${barred} ${gap === '' ? 'ir:gap-ir-1' : gap} ${each} ${this.space(numbered ? ['tabpadding', 'numbergap', 'numbertone'] : ['tabpadding'])} ${this.space(['tabweight', 'chosenweight', 'barthickness', 'railthickness'])}`,
      );
      return;
    }
    // Tabs drawn as steps (0258): a ring over each one's words and a line to the next. The list's steps look draws them too.
    if (look === 'steps') {
      this.paint('ir:flex ir:w-full ir:max-w-full ir:min-w-0 ir:flex-wrap ir:gap-ir-2 ir:font-ir-body ir:text-ir-ink ir:ir-steps ir:ir-steps-below ir:ir-steps-equal');
      return;
    }
    // Joined parts share their edges: one line, no room between, and square corners where two meet (0208).
    if (look === 'joined') {
      this.paint(`${this.flag('upright') ? 'ir:w-fit ir:max-w-full ir:ir-joined-upright' : `${this.flag('fit') ? 'ir:w-fit ir:max-w-full' : 'ir:w-full ir:max-w-full'} ir:ir-joined`} ${spread.first === undefined ? '' : SPREAD_CLASSES[spread.first]} ${spread.classes} ${grow === 'none' ? '' : growing.grow} ${this.space(['padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend'])} ${this.flag('equal') ? 'ir:ir-equal!' : ''}`);
      return;
    }
    // A row that fits what it holds is no size container: one as wide as its content would measure nothing.
    const box = this.flag('fit') ? 'ir:flex-none ir:w-fit ir:max-w-full' : 'ir:@container ir:w-full ir:max-w-full';
    // Overlapping pictures (0101): one line, no room between, each item after the first a step over the one before.
    const overlap = this.space(['overlap']);
    if (overlap !== '') {
      this.paint(`${box} ir:flex ir:min-w-0 ir:flex-nowrap ir:gap-0 ir:*:shrink-0 ir:[&>*+*]:-ms-(--ir-overlap) ${overlap} ${SPREAD_CLASSES[spread.first ?? 'start']} ${spread.classes} ${align.first === undefined ? growing.align : `${ALIGN_CLASSES[align.first]} ${align.classes} ${WORDS_AS_THEY_ARE}`} ${this.space(['padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend'])}`);
      return;
    }
    this.paint(
      `${box} ir:flex ir:min-w-0 ir:*:min-w-0 ${flow.first === undefined ? NARROW_CLASSES[narrow] : `${NARROW_CLASSES[narrow]} ${down} ${flow.classes}`} ${look === 'bar' ? 'ir:gap-(--bar-gap)' : gap === '' ? NARROW_GAPS[narrow] : gap} ${SPREAD_CLASSES[spread.first ?? 'start']} ${spread.classes} ${align.first === undefined ? (flow.first === 'down' ? 'ir:items-stretch' : growing.align) : `${ALIGN_CLASSES[align.first]} ${align.classes} ${WORDS_AS_THEY_ARE}`} ${growing.grow} ${this.choice('push', PUSHES, 'none') === 'last-end' ? 'ir:*:last:ms-auto' : ''} ${this.space(['padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend'])} ${LOOK_CLASSES[look]} ${each} ${this.flag('equal') ? 'ir:ir-equal!' : ''}`,
    );
  }
}

reflect(IrRow);
