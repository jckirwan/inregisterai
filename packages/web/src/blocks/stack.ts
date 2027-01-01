import { holdBox, inline } from './inline.ts';
import { ownValue } from '../own.ts';
import { IrBlock, reflect } from './base.ts';
import { placeByScreen } from './place.ts';
import { drawBetween, LINES_BETWEEN } from './between.ts';
import { FILLED, FILLING_WASHES, surfaceClasses, tintWords } from './panel.ts';

/** The old names of a gap, until the check refuses them (0024). They mean steps 2, 3 and 5 of the space scale. */
const OLD_GAPS: Readonly<Record<string, string>> = { small: '2', regular: '3', large: '5' };
const PUSHES = ['none', 'last-down'] as const;
const ALIGNS = ['start', 'center', 'end', 'fit'] as const;
const SPREADS = ['start', 'center', 'end', 'apart', 'around', 'evenly'] as const;
const SPREAD_CLASSES: Readonly<Record<(typeof SPREADS)[number], string>> = { start: 'ir:justify-start', center: 'ir:justify-center', end: 'ir:justify-end', apart: 'ir:justify-between', around: 'ir:justify-around', evenly: 'ir:justify-evenly' };
const SPREAD_VALUES = { justify: { start: 'flex-start', center: 'center', end: 'flex-end', apart: 'space-between', around: 'space-around', evenly: 'space-evenly' } } as const;

/** A line across between two items of a stack. It takes the stack's width, however the items line up. */
const BETWEEN: Readonly<Record<(typeof LINES_BETWEEN)[number], string>> = {
  solid: 'ir:ir-rule ir:self-stretch',
  dashed: 'ir:ir-rule-dashed ir:self-stretch',
  dotted: 'ir:ir-rule-dashed ir:border-dotted! ir:self-stretch',
};
const HEIGHTS = ['auto', 'screen', 'stays'] as const;
const HEIGHT_CLASSES: Readonly<Record<(typeof HEIGHTS)[number], string>> = { auto: '', screen: 'ir:min-h-dvh', stays: 'ir:ir-stays' };

// Centre puts each block in the middle and centres its words.
const ALIGN_CLASSES: Readonly<Record<(typeof ALIGNS)[number], string>> = {
  start: '',
  center: 'ir:items-center ir:text-center ir:*:max-w-full',
  // Each block at its own width, at the end side or the start side (0208). Start stretches, as it always has.
  end: 'ir:items-end ir:text-end ir:*:max-w-full',
  fit: 'ir:items-start ir:*:max-w-full',
};

/** What each value means at a later screen size (0102): start is how a stack is with no align, its blocks its whole width. */
const PLACE_VALUES = { items: { start: 'normal', center: 'center', end: 'flex-end', fit: 'flex-start' }, text: { start: 'start', center: 'center', end: 'end', fit: 'start' } } as const;

const PUSH_CLASSES: Readonly<Record<(typeof PUSHES)[number], string>> = {
  none: '',
  'last-down': 'ir:ir-push-last ir:grow',
};

const LOOKS = ['none', 'quiet', 'side', 'rail', 'menu', 'menu-ticks', 'options', 'notices', 'sections', 'label-resting', 'label-raised', 'tree', 'breakout'] as const;

/**
 * The notices look (0055): the stack holds short notes, such as a toast's, fixed in the bottom corner at the reading end of the
 * screen, in the product's toast layer above the page and its bars. It is as wide as the brand's overlay width, never wider than the
 * screen less room on each side, and above a bar at the bottom. It takes no presses itself, so the page under its empty room stays
 * reachable; what is placed in it does. Every value is a brand setting.
 */
/** Where the notices stand when a use names a place (0183): a corner or the middle of an edge. Start and end follow the reading direction. */
const PINS = ['bottom-end', 'bottom', 'bottom-start', 'end', 'start', 'top-end', 'top', 'top-start'] as const;
const NOTICES = `ir:fixed ir:ir-layer-toast ir:w-[min(var(--notice-width),calc(100vw-var(--space-4)*2))] ir:pointer-events-none ir:*:pointer-events-auto ir:[&>*]:w-full ir:[&>*]:max-w-none ir:end-(--notice-inset) ir:bottom-[calc(var(--ir-bar-bottom,0px)+var(--notice-inset))]`;

/**
 * The menu look (0055): every button placed in the stack is drawn as a row of a list, as a menu's items are, not as a brand button.
 * Full width, words at the start in the body face at the brand's menu row size (the small size unless it sets one), a soft fill under it when hovered or focused, and the keyboard
 * ring drawn inside it so a list that scrolls never clips it. Each rule is marked important, so it wins over the button's own look
 * and its emphasis. The stack is at least as wide as the brand's --menu-list-width-min, the menu width unless it says another (marked important too, so the stack's own min-w-0 does not undo it, issue 151), and scrolls when longer than --list-height-max.
 * Every value is a brand setting.
 */
const MENU_ROWS = 'ir:min-w-(--menu-list-width-min)! ir:max-h-(--list-height-max) ir:overflow-y-auto ir:text-start ir:ir-menu-rows ir:[&_button]:ir-focus-inset';

/**
 * The options look (0055): the stack is a list of choices that opens over the page, as a combobox's does, and every option placed
 * in it is a row. The box has the overlay's edge, surface and motion, a little padding, and scrolls when longer than
 * --list-height-max. Each shown row is full width, words at the start in the body face at the small size, with a soft fill under
 * it when hovered or when it is the active choice. The option draws its own words, the typed part heavier and a tick on the
 * chosen one. Every value is a brand setting.
 */
const OPTION_ROWS = [
  'ir:ir-frame-overlay ir:ir-motion-overlay ir:m-0 ir:overflow-y-auto ir:rounded-ir-card ir:bg-ir-overlay ir:max-h-(--list-height-max) ir:p-ir-1 ir:text-start',
  'ir:ir-option-rows',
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
const RESTING = 'ir:relative ir:ir-named ir:ir-named-resting';
const RAISED = 'ir:relative ir:ir-named ir:ir-named-raised ir-labels-on-edge';

/**
 * The page being shown in a rail, as the open side bar draws it (a `region` with look side): the brand's current fill, words and
 * mark. A link's own current look is muted words, which on an icon alone reads as faded.
 */
const RAIL_CURRENT = 'ir:[&_a]:rounded-ir-control ir:[&_a[aria-current=page]]:ir-nav-current';

// Its width is the sidebar's, not a share of its place, so a column or a row that holds it is that wide too.
const SIDE = 'ir:h-full ir:w-(--sidebar-width) ir:max-w-full ir:[ir-row>&]:shrink-0 ir:p-ir-2 ir:border-e-(length:--rule-width) ir:border-solid ir:border-ir-line ir:[&:has(>[hidden])]:w-(--sidebar-folded-width,fit-content)';

/** A look for what is placed in the stack (0055). With quiet the words are in the muted colour, at normal line height, as a message's longer words are. */
const LOOK_CLASSES: Readonly<Record<(typeof LOOKS)[number], string>> = {
  none: '',
  quiet: 'ir:ir-quiet-words',
  // A strip down the side of a page, as the sidebar draws it: the brand's sidebar width with a line down its end. While a part in
  // it is hidden, such as its folded navigation, it is only as wide as what still shows. Side then drops the line; rail keeps it.
  // A rail is also that narrow while each of its links shows only its icon.
  side: `${SIDE} ir:[&:has(>[hidden])]:border-e-0`,
  rail: `${SIDE} ${RAIL_CURRENT} ir:[&:has(ir-link[iconalone=true]):not(:has(ir-link:not([iconalone=true])))]:w-(--sidebar-folded-width,fit-content)`,
  menu: MENU_ROWS,
  'menu-ticks': `${MENU_ROWS} ir:ir-menu-ticks`,
  options: OPTION_ROWS,
  notices: NOTICES,
  sections: SECTIONS,
  'label-resting': RESTING,
  'label-raised': RAISED,
  tree: 'ir:ir-tree-items',
  // No look of its own: a container with breakout reads it, and lets this one reach its whole width.
  breakout: '',
};

/** Where a side or a rail has its line: down its end edge as the look draws it, nowhere, or down its start edge, for a strip on the other side. */
const EDGE_CLASSES = { line: '', none: 'ir:border-e-0', start: 'ir:border-e-0 ir:border-s-(length:--rule-width)' } as const;

/** `ir-stack`: places blocks one under another. Props: `gap`, `push`, `align`, `look`, `edge`, `height`, `padding`, `paddinginline`, `paddingblock`, `paddingstart`, `paddingend`, `spread`, `boxheight`, `dividers`, `wash`, `washwords`, `round`, `shadow`, `surface`, `fill`, `rowhover`, `scrim`, `scrimfade`, `backdropblur`, `foldheight`, `unseen`, `hoverwash`, `foldcorner`, `chosenfill`, `chosentone`. Slot: `items` (its children). */
export class IrStack extends IrBlock {
  static readonly observedAttributes = ['react', 'gap', 'push', 'align', 'look', 'edge', 'height', 'padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend', 'wash', 'washwords', 'round', 'shadow', 'surface', 'washedge', 'pin', 'offset', 'boxwidth', 'boxheight', 'fill', 'scrim', 'scrimfade', 'backdropblur', 'spread', 'dividers', 'foldheight', 'unseen', 'hoverwash', 'foldcorner', 'chosenfill', 'chosentone', 'shown', 'scrimstrength', 'joinedabove'] as const;

  declare gap: string;
  declare push: string;
  declare align: string;
  declare look: string;
  declare washwords: string;
  declare padding: string;

  /** Where the notices stand when a use names a place (`pin`) or a distance, the bottom end corner unless it says another (0183). */
  #place(look: string): void {
    const pin = look === 'notices' && (this.hasAttribute('pin') || this.hasAttribute('offset')) ? this.choice('pin', PINS, 'bottom-end') : '';
    const off = 'var(--ir-offset, var(--notice-inset))';
    const [top, start, end] = [pin.startsWith('top'), pin.endsWith('start'), pin === 'start' || pin === 'end'];
    const centred = pin === 'top' || pin === 'bottom';
    inline(this, {
      top: pin === '' ? '' : top ? `calc(var(--ir-bar-top, 0px) + ${off})` : end ? '50%' : 'auto',
      bottom: pin === '' ? '' : top || end ? 'auto' : `calc(var(--ir-bar-bottom, 0px) + ${off})`,
      // Zero is said as the space step, which a browser keeps as two words where it would join two plain ones into one.
      'inset-inline-start': pin === '' ? '' : centred ? 'var(--space-0)' : start ? off : 'auto',
      'inset-inline-end': pin === '' ? '' : centred ? 'var(--space-0)' : start ? 'auto' : off,
      'margin-inline': centred ? 'auto' : '',
      translate: end ? '0px -50%' : '',
    });
  }

  /** Whether a mouse is over it or focus is in it, read only with `hoverwash`. */
  #over = false;
  #listens = false;

  /** With `hoverwash`, the other wash is drawn under a mouse and while focus is inside. No other stack listens. */
  #listen(): void {
    if (this.#listens || !this.hasAttribute('hoverwash')) return;
    this.#listens = true;
    const set = (over: boolean): void => {
      if (this.#over === over) return;
      this.#over = over;
      this.#draw();
    };
    this.addEventListener('pointerenter', event => (event.pointerType === 'mouse' ? set(true) : undefined));
    this.addEventListener('pointerleave', () => set(this.contains(this.ownerDocument.activeElement)));
    this.addEventListener('focusin', () => set(true));
    this.addEventListener('focusout', event => set(event.relatedTarget instanceof Node && this.contains(event.relatedTarget)));
  }

  protected override update(): void {
    // A focus ring round the whole box while something in it has focus, as on a card.
    this.classList.toggle('ir:ir-card-ring', this.getAttribute('react') === 'ring');
    this.#listen();
    this.#draw();
    holdBox(this, this.space(['boxwidth']), this.space(['boxheight']));
  }

  /** A list of options with no panel of its own, and with its chosen one filled, when asked. */
  #options(): string {
    const bare = this.getAttribute('edge') === 'none' ? 'ir:border-0! ir:bg-transparent! ir:shadow-none!' : '';
    return `${bare} ${this.flag('chosenfill') ? `ir:ir-option-filled ${this.space(['chosentone'])}` : ''}`;
  }

  #draw(): void {
    const named = this.scaleStep('gap', '3');
    const gap = ownValue(OLD_GAPS, named) ?? named;
    const push = this.choice('push', PUSHES, 'none');
    const look = this.choice('look', LOOKS, 'none');
    const hovered = this.#over ? this.scaleStep('hoverwash', '') : '';
    const wash = hovered || this.scaleStep('wash', '');
    // A clear wash has no fill for words or a field to be drawn on, so it has nothing to hand them.
    // A wash of the action colour or a scrim is dark or strong, so what is in it takes the colours that read on it (0090, 0107).
    // A full data colour is as strong as the action fill, so what is in it takes its words too.
    const fill = this.scaleStep('fill', '');
    // Under a hover every word inside takes the wash's words, which the floors hold on it.
    const filled = fill !== '' || (hovered !== '' && hovered !== 'clear') || FILLING_WASHES.includes(wash) || (this.flag('washwords') && wash !== '' && wash !== 'clear');
    // A surface of its own takes the place of the wash's colours.
    const surface = this.scaleStep('surface', '');
    // The step is a variable that does not pass down, so what the stack holds keeps its own shadow.
    const shadow = this.space(['shadow']);
    // The side looks are as tall as their column, which would win over the height of a column that stays.
    const height = this.choice('height', HEIGHTS, 'auto');
    const align = placeByScreen(this, 'align', ALIGNS, PLACE_VALUES);
    // Blocks that sit in the middle at any screen size are held to the stack's width. Start at the smallest says so when a later size differs.
    const centred = (align.first ?? 'start') !== 'start' || /center|end|fit/.test(this.getAttribute('align') ?? '');
    const aligned = `${ALIGN_CLASSES[align.first ?? 'start']} ${align.stepped ? `${align.first === 'start' ? 'ir:text-start' : ''} ${centred ? 'ir:*:max-w-full' : ''} ${align.classes}` : ''}`;
    const spread = placeByScreen(this, 'spread', SPREADS, SPREAD_VALUES);
    // The least height one use names, a step of the brand's boxheight scale, so spread has room to share (0208).
    const least = this.space(['boxheight']);
    inline(this, { 'min-block-size': least === '' ? '' : 'var(--ir-box-height)' });
    const dividers = (): void => {
      const line = this.choice('dividers', ['', ...LINES_BETWEEN] as const, '');
      drawBetween(this, line, line === '' ? '' : BETWEEN[line]);
    };
    dividers();
    if (this.hasAttribute('dividers')) this.watchChildren(dividers);
    // The sections look takes its room from the brand's rhythm, not a step.
    this.#place(look);
    // A scrim of the light kind, one that runs to solid at an end, and a blur of what is behind: each on this stack alone.
    const fade = this.choice('scrimfade', ['none', 'up', 'down'] as const, 'none');
    const blur = this.scaleStep('backdropblur', '');
    const cover = [this.getAttribute('scrim') === 'light' ? 'ir:ir-scrim-light' : '', fade === 'up' ? 'ir:ir-scrim-fade-up' : fade === 'down' ? 'ir:ir-scrim-fade-down' : '', blur === '' || blur === 'none' ? '' : `ir-backdropblur-${blur} ir:ir-blur-behind`].join(' ');
    const corner = this.choice('foldcorner', ['', 'start', 'end'] as const, '');
    this.paint(`ir:flex ir:min-w-0 ir:flex-col ${look === 'sections' ? '' : this.perScreen('gap') || `ir-gap-${gap}`} ${PUSH_CLASSES[push]} ${aligned} ${spread.first === undefined ? '' : SPREAD_CLASSES[spread.first]} ${spread.classes} ${least} ${this.space(['padding', 'paddinginline', 'paddingblock', 'paddingstart', 'paddingend'])} ${hovered === '' ? this.looks(['wash']) : `ir-wash-${hovered}`} ${this.looks(['fill', 'round'])} ${shadow === '' ? '' : `ir:[box-shadow:var(--ir-shadow)] ${shadow}`} ${look === 'notices' ? `${NOTICES} ${this.space(['offset'])}` : height === 'stays' ? LOOK_CLASSES[look].replace('ir:h-full ', '') : LOOK_CLASSES[look]} ${HEIGHT_CLASSES[height]} ${EDGE_CLASSES[this.choice('edge', ['line', 'none', 'start'] as const, 'line')]} ${filled || surface === 'inverse' ? 'ir:[print-color-adjust:exact]' : ''} ${surface === '' ? (filled ? FILLED : '') : `ir:text-ir-ink ${surfaceClasses(surface, '')}`} ${tintWords(wash)} ${this.flag('washedge') ? 'ir-washedge' : ''} ${cover} ${this.hasAttribute('foldheight') ? `ir:ir-fold ir:ir-focus-inset ${this.space(['foldheight'])}` : ''} ${this.flag('unseen') ? 'ir:not-focus-within:sr-only' : ''} ${corner === '' ? '' : `ir:ir-fold-corner ${corner === 'start' ? 'ir:ir-fold-corner-start' : 'ir:ir-fold-corner-end'}`} ${look === 'options' ? this.#options() : ''}`);
    this.#reach();
  }

  #folds: ResizeObserver | undefined;

  /** A folded stack that scrolls and holds nothing to focus takes focus itself, so a keyboard can scroll it (2.1.1). */
  #reach(): void {
    if (!this.hasAttribute('foldheight')) {
      if (this.#folds === undefined) return;
      this.#folds.disconnect();
      this.#folds = undefined;
      this.removeAttribute('tabindex');
      return;
    }
    if (typeof ResizeObserver !== 'function' || this.#folds !== undefined) return;
    this.#folds = new ResizeObserver(() => {
      // Held at its height, the box no longer grows as more is drawn in it, so what it holds is watched too.
      for (const child of this.children) this.#folds?.observe(child);
      // Only a box that scrolls: one that a behaviour holds shut (`unfold-cut`) is opened by its button.
      const scrolls = !this.hasAttribute('data-ir-folded') && this.scrollHeight > this.clientHeight + 1;
      if (scrolls && this.querySelector('a[href], button, input, select, textarea, [tabindex]') === null) this.tabIndex = 0;
      else this.removeAttribute('tabindex');
    });
    this.#folds.observe(this);
  }
}

reflect(IrStack);
