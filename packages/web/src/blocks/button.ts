import { holdWidth, inline } from './inline.ts';
import type { Adds } from '../contract/fields.ts';
import { badgeSteps, BADGE_LOOK } from './badge.ts';
import { describeBy, descriptionOf, spokenName } from './described.ts';
import { IrBlock, reflect } from './base.ts';
import { labelId, wireControl } from './field.ts';
import { CARD_HOVER_CLASSES } from './card-hover.ts';
import { Hold } from './hold.ts';
import { drawIcon, stepIcon } from './icons.ts';
import { ROW_LOOK } from './floating.ts';
import { NAV_ITEM } from './nav-look.ts';
import { ownToneClass } from './panel.ts';

/** The look every kind of button shares, but for the size of its words. Each value is a brand setting. */
export const BUTTON_FRAME =
  'ir:ir-focus ir:ir-frame-button ir:ir-type-button ir:inline-flex ir:cursor-pointer ir:items-center ir:justify-center ir:gap-ir-2 ir:rounded-[var(--radius-button,var(--radius-control))] ir:bg-ir-button-surface ir:text-center ir:text-ir-button-ink';

/** A keyboard key drawn inside a button, as `ir-key` draws one. */
export const KEY_LOOK = 'ir:ir-frame-key ir:inline-block ir:rounded-ir-control ir:bg-ir-surface ir:px-ir-2 ir:font-ir-code ir:text-ir-size-small ir:text-ir-ink';

/**
 * The room the arrow of a button that opens a box adds to the button's own gap, so its distance from the words is the brand's
 * `--arrow-gap` (0065). The button's gap is the second space step. A use that names a gap step of its own keeps that gap before
 * the arrow, since one class per step would grow the stylesheet for a look no brand has asked for.
 */
const ARROW_GAP = 'ir:ms-[calc(var(--arrow-gap)_-_var(--space-2))]';

/** The look every kind of button shares, with the brand's button size for its words. */
export const BUTTON_LOOK = `${BUTTON_FRAME} ir:text-ir-size-button`;

/**
 * A button drawn as its symbol alone (`iconframe: square` with the text emphasis), such as a close button: no fill and no edge,
 * the symbol in the text colour, and under a pointer a wash of its own colour, as much as the brand's `--symbol-hover-wash`.
 */
export const BARE_SYMBOL = 'ir:ir-focus ir:ir-motion-colour ir:inline-flex ir:cursor-pointer ir:items-center ir:justify-center ir:rounded-[var(--radius-button,var(--radius-control))] ir:bg-transparent ir:text-ir-ink ir:hover:bg-[color-mix(in_oklab,currentColor_var(--symbol-hover-wash),transparent)]';

/**
 * The room round an icon shown alone (`iconframe`). `square`: at least the tap size each way, with the second space step all
 * round, as a close button has. `padded`: the tap height, with the fourth space step to the sides and the second above and
 * below, or the third to the sides at the compact density, as a toolbar's icon button has.
 */
export const ICON_FRAMES = ['square', 'padded'] as const;

/** A button that takes the colour of the words round it, which only one drawn as words alone can (0258). */
const inherits = (button: HTMLElement, emphasis: string): string => (emphasis === 'text' && button.hasAttribute('inheritink') && button.getAttribute('inheritink') !== 'false' ? 'ir-inheritink' : '');

/** The ways `move` points: the product's own symbol for moving an item one place, which `reorder` listens for. */
const MOVES = ['up', 'down'] as const;

/**
 * `ir-button`: starts an action when pressed. Props: `density`, `emphasis`, `size`, `weight`, `tone`, `wash`, `outline`, `face`, `tracking`, `leading`, `case`, `icon`, `iconplace`, `iconsize`, `icontone`, `badgetone`, `cardhover`, `reach`, `fieldheight`, `arrow`, `submits`, `disabled`. Text slots: `label`, `reason`, `badgelabel`. Event: `press`.
 * With `done` and `donelabel`, it is a done step or task: the brand's check is its icon and the words are said after the label.
 * With `badgecount` and `badgelabel`, a count stands after the words in a badge, and the button is heard as "Columns, 2 hidden".
 * With `iconframe` the count sits over the corner of the icon. Drawn as its icon alone and disabled, it says why on request (0103).
 * `round` is a step of the round scale for the frame of `iconframe`, such as a circle in a brand whose buttons are square.
 *
 * `size`, `weight`, `tone` and `face` are steps of the brand's size, weight, tone and face scales. Without them the words take the brand's button size, weight and face, and the colour of their emphasis. A `tone` is held readable on the page's surfaces, so it is not drawn on a filled button; it replaces the words' colour in every state, so use it for a button drawn as a field, such as a select's.
 * A `text` button has no padding to its sides. At the compact density it has none above and below either, so it is the
 * brand's compact height and no taller; at the regular density, and with none, it keeps the tap height.
 * `dashed` draws a second button's edge dashed, and `padded` gives a text button the room the brand's buttons have.
 * With `reach: words` a text button is only as tall as its words, which may be under 24px. WCAG 2.2 allows that only by its
 * spacing exception (2.5.8): a 24px circle round it touches no other target. The check allows it only on a text button with
 * no density and no tap step, and the WCAG gate measures the spacing on every page (0029, 0048).
 * `iconsize` and `icontone` are steps of the icon and tone scales for the icon alone. A tone is held readable on the brand's
 * surfaces, so it is not drawn on a filled button (primary, danger, success, warning, or no emphasis).
 * `wash` and `outline` are steps of the wash and edge scales: a soft fill with its own words, and the colour of the edge. With an outline and a second button, a button is drawn as a field, as a select's trigger is.
 * With `arrow` set to `none`, a button that opens a box draws no arrow after its words. With `arrowicon`, the arrow is that icon, by name from the assets registry, instead of the brand's down symbol.
 * With `hint`, quiet words stand at the far end, or a key with `hintlook: key`, such as a menu row's shortcut. With `arrowplace: end`
 * the arrow of a button that opens a box stands at the far end too.
 * With an `image` in its `picture` slot the picture is the button, named by `label`. `current` says it is the chosen one
 * (`aria-current`), marked as `currentmark` says. `waitingplace: beside` keeps the words while it waits, and `fullwidth` fills its place.
 * With `fieldheight` the button stands at the brand's field height, not its button height: a button drawn as a field, such as a select's trigger.
 * With `iconalone` and an icon, only the icon shows: the label stays as the name a screen reader says, and a button that opens
 * something draws no arrow.
 * With `cardhover` set to `nudge`, its icon slides toward the reading end when its card is hovered or has focus inside it.
 *
 * With `submits`, it is the button that sends the form it sits in, so pressing Enter in a field of that form works too.
 *
 * While the action it started is still running, further presses are ignored. If the action takes longer than the brand's short
 * wait (`--motion-wait`), the words give way to a spinner. The button keeps its width, its words stay for a screen reader,
 * and it says `aria-busy` and `aria-disabled`. When the action ends, success or failure, it is as it was.
 *
 * Two blocks that open a box, `menu` and `popover`, use a button in two further ways. A button a menu or tabs hold as a
 * row of their list is told so with `data-ir-row`, and is drawn as a row, not as a brand button, and keeps everything else
 * a button does. The button never looks at what is round it to decide (0053). The button that opens a menu has
 * `data-ir-opens`, and one a composition uses to open a box, such as a popover's, has the setting `expands`. Either adds a small arrow after its words and sizes it to its words, and the arrow turns over while the box is open.
 */
export class IrButton extends IrBlock {
  static readonly observedAttributes = ['boxwidth', 'chips', 'field', 'iconframe', 'move', 'label', 'spokenlabel', 'description', 'waiting', 'name', 'value', 'resets', 'density', 'emphasis', 'size', 'weight', 'tone', 'wash', 'outline', 'face', 'tracking', 'case', 'icon', 'iconplace', 'iconsize', 'icontone', 'cardhover', 'reach', 'submits', 'disabled', 'reason', 'tap', 'controlsize', 'expands', 'maxwidth', 'iconalone', 'shadow', 'fieldheight', 'arrow', 'arrowicon', 'nowrap', 'align', 'gap', 'paddinginline', 'paddingblock', 'leading', 'dashed', 'padded', 'badgecount', 'badgelabel', 'badgetone', 'done', 'donelabel', 'cover', 'round', 'hint', 'hintlook', 'arrowplace', 'leastwidth', 'look', 'waitingplace', 'current', 'currentmark', 'fullwidth', 'motion', 'controls', 'inheritink', 'ownlook', 'showlabel'] as const;

  /** A list, so it is handed in as one and never written as an attribute. */
  declare chips: unknown;

  declare label: string;
  declare controls: string;
  declare value: string;
  declare density: string;
  declare emphasis: string;
  declare size: string;
  declare weight: string;
  declare tone: string;
  declare wash: string;
  declare outline: string;
  declare face: string;
  declare tracking: string;
  declare leading: string;
  declare case: string;
  declare icon: string;
  declare iconplace: string;
  declare iconsize: string;
  declare icontone: string;
  declare cardhover: string;
  declare reach: string;
  declare disabled: string;
  declare reason: string;
  declare nowrap: string;
  declare align: string;
  declare gap: string;
  declare paddinginline: string;
  declare paddingblock: string;
  declare submits: string;
  declare badgecount: string;
  declare badgelabel: string;
  declare badgetone: string;
  declare done: string;
  declare donelabel: string;
  declare round: string;
  declare waitingplace: string;
  declare current: string;
  declare currentmark: string;
  declare fullwidth: string;

  #button: HTMLButtonElement | undefined;
  #named = false;
  #words: HTMLSpanElement | undefined;
  #icon: HTMLElement | undefined;
  #badge: HTMLElement | undefined;
  /** What the page put in the picture slot, taken once. */
  #pictures: ChildNode[] | undefined;
  /** Whether this button set its own `aria-current`, so that it takes off only what it put on. */
  #marked = false;
  #guards = false;

  /** What the page put inside the block. A button drawn on a server already holds its button: what is in it there is the page's. */
  #given(): ChildNode[] {
    const drawn = this.querySelector(':scope > button');
    const from = drawn === null ? [...this.childNodes] : [...drawn.childNodes];
    return from.filter(node => node instanceof Element && (node.localName === 'ir-image' || node.localName === 'ir-colour-area' || node.localName === 'ir-avatar'));
  }
  readonly #hold = new Hold(this, () => ({ button: this.#button, beside: this.getAttribute('waitingplace') === 'beside', hide: [this.#words, this.#icon, this.#badge].filter((part): part is HTMLElement => part !== undefined) }));

  /** Holds the button until a run ends. A form calls this on its submit button while the form's action runs. */
  hold(run: Promise<unknown>): void {
    this.#hold.start(run);
  }

  /** Holds the button while another button of its group works (0093). Hands back the way to let go. */
  holdShared(): () => void {
    return this.#hold.share();
  }

  /** Whether an action started by this button, its form or its group is still running. */
  get working(): boolean {
    return this.#hold.active;
  }

  /**
   * What the button stands for is its value: sent with a form, and read by a behaviour that keeps which are chosen, such as
   * a tree's. A button that submits carries its name too, as any submit button does.
   */
  #carry(): void {
    const button = this.#button;
    if (button === undefined) return;
    const name = this.getAttribute('name') ?? '';
    if (this.flag('submits') && name !== '') button.name = name;
    else button.removeAttribute('name');
    const stands = this.getAttribute('value');
    if (stands !== null) button.value = stands;
    else button.removeAttribute('value');
    this.#listen();
  }

  /** Where this button listens for its form's data being gathered, while it has a name to add to it. */
  #asked: Node | undefined;

  /**
   * A named button that does not submit adds its value as its form's data is gathered, such as the choice picked from the list
   * it opens. It makes no field of its own: the browser asks, with the `formdata` event.
   */
  readonly #tell = (event: Event): void => {
    const added = this.#adds();
    if (added !== undefined && event.target === this.#button?.form) (event as FormDataEvent).formData.append(...(added as [string, string]));
  };

  /** What it adds to its form's data, which the contract layer asks its control for too. A button that submits adds its own as the browser does. */
  #adds(): readonly [string, string] | undefined {
    const name = this.getAttribute('name') ?? '';
    return name === '' || this.flag('submits') || this.flag('disabled') ? undefined : [name, this.getAttribute('value') ?? ''];
  }

  #listen(): void {
    const at = this.isConnected && this.hasAttribute('name') ? this.getRootNode() : undefined;
    if (at === this.#asked) return;
    this.#asked?.removeEventListener('formdata', this.#tell);
    at?.addEventListener('formdata', this.#tell);
    this.#asked = at;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.#listen();
  }

  disconnectedCallback(): void {
    this.#listen();
  }

  declare motion: string;

  /** The icon by its name, or, with `motion: burger`, three lines that turn into a cross while the button says open or pressed. */
  #symbol(name: string): HTMLElement {
    if (this.getAttribute('motion') !== 'burger') return drawIcon(name);
    const lines = document.createElement('span');
    lines.className = 'ir:size-ir-icon';
    lines.dataset.irBurger = '';
    lines.dataset.irIcon = name;
    lines.setAttribute('aria-hidden', 'true');
    lines.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
    return lines;
  }

  /** The icon last asked for, so one that changes can turn in (0201). */
  #iconAsked: string | undefined;

  protected override update(): void {
    const asked = this.getAttribute('icon') ?? '';
    const first = this.#iconAsked === undefined;
    if (this.getAttribute('motion') === 'swap' && this.#iconAsked !== undefined && this.#iconAsked !== asked) queueMicrotask(() => this.querySelector('[data-ir-icon]')?.classList.add('ir:ir-swap-in'));
    this.#iconAsked = asked;
    // A first draw has no button yet for a spinner to stand in, so it is drawn before the hold.
    if (first) this.#draw();
    this.#hold.outside(this.flag('waiting'), first && this.getAttribute('waitingplace') === 'beside');
    this.#draw();
    this.#least();
    holdWidth(this, this.space(['boxwidth']));
    this.#mark();
    this.#carry();
  }

  /** `leastwidth`: the button is at least this step of the extent scale wide, never more than its room, and grows with its words. */
  #least(): void {
    const step = this.space(['leastwidth']);
    this.holdClasses('leastwidth', step);
    const control = this.querySelector('button');
    if (control !== null && (step !== '' || control.hasAttribute('style'))) inline(control, { 'min-inline-size': step === '' ? '' : 'min(var(--ir-least-width), 100%)' });
  }

  /** A picture as the whole button: the button holds it and is named by its label, never by the picture. */
  /** What is written in the host after its picture was taken into the button is kept out. */
  #guard(): void {
    if (this.#guards) return;
    this.#guards = true;
    this.guardChildren(() => [this.#button]);
  }

  #drawPicture(pictures: readonly ChildNode[]): void {
    this.paint('ir:inline-block ir:max-w-full');
    delete this.dataset.irMissing;
    const button = this.#control();
    this.#guard();
    button.type = this.flag('submits') ? 'submit' : this.flag('resets') ? 'reset' : 'button';
    button.className = `ir:ir-focus ir:relative ir:block ir:max-w-full ir:min-h-ir-tap ir:min-w-ir-tap ir:cursor-pointer ir:rounded-[var(--radius-button,var(--radius-control))] ir:bg-transparent ir:p-0 ${this.looks(['round'])} ${this.flag('cover') ? 'ir:ir-cover' : ''}`.replace(/\s+/g, ' ').trim();
    button.setAttribute('aria-label', spokenName(this, this.getAttribute('label') ?? ''));
    describeBy(button, undefined);
    this.#words = undefined;
    this.#icon = undefined;
    this.#badge = undefined;
    this.#put(button, pictures);
    this.#hold.paint();
  }

  /** `current` says this is the chosen one. Without it, what a behaviour set stays. */
  #mark(): void {
    const button = this.#button;
    if (button === undefined) return;
    if (this.flag('current')) {
      button.setAttribute('aria-current', 'true');
      this.#marked = true;
    } else if (this.#marked) {
      button.removeAttribute('aria-current');
      this.#marked = false;
    }
    const mark = this.choice('currentmark', ['bar', 'line', 'fill', 'solid', ''] as const, '') || (this.flag('current') ? 'bar' : '');
    if (mark !== '') button.classList.add(`ir-current-${mark}`);
  }

  /** `chips`: the words drawn as chips in place of the label, which stays as the name a screen reader says. */
  #chips(): HTMLElement | undefined {
    const words: unknown = this.chips;
    if (!Array.isArray(words) || words.length === 0) return undefined;
    const row = document.createElement('span');
    row.setAttribute('aria-hidden', 'true');
    row.setAttribute('data-ir-chips', '');
    row.className = 'ir:flex ir:min-w-0 ir:flex-1 ir:flex-wrap ir:gap-ir-1 ir:text-start';
    for (const word of words) {
      const chip = document.createElement('span');
      chip.className = `${BADGE_LOOK} ir:inline-flex ir:min-h-(--tag-height) ir:items-center ir:px-ir-2`;
      chip.textContent = String(word);
      row.append(chip);
    }
    return row;
  }

  #draw(): void {
    this.#pictures ??= this.#given();
    const pictures = this.#pictures;
    if (pictures.length > 0) {
      if (!this.flag('showlabel')) return this.#drawPicture(pictures);
      this.#guard();
    }
    const move = MOVES.find(one => one === this.getAttribute('move'));
    const iconName = move === undefined ? (this.getAttribute('icon') ?? '') : 'down';
    // An icon shown alone in a frame of its own (0066 audit): the frames the close button and the icon button had.
    const iconFrame = iconName === '' ? undefined : ICON_FRAMES.find(one => one === this.getAttribute('iconframe'));
    if (iconFrame !== undefined) return this.#drawIconFrame(iconFrame, iconName, move);
    delete this.dataset.irMissing;
    // A button drawn as words alone is only as wide as its words, like a link in a line.
    const bare = this.scaleStep('emphasis', '') === 'text';
    // A button that opens a box beside it says so with `expands` (a composition, 0053) or `data-ir-opens` (a coded block).
    const opens = this.hasAttribute('data-ir-opens') || this.flag('expands');
    // A button that opens something hugs its words, unless it is given a width step: then it is that wide, never wider than its place.
    // A button of words alone takes the width too when its arrow is asked to the far end, such as a group's row in a side bar.
    const wide = (opens && (!bare || this.choice('arrowplace', ['words', 'end'] as const, 'words') === 'end') && this.scaleStep('maxwidth', '') !== '') || this.scaleStep('boxwidth', '') !== '';
    const full = this.flag('fullwidth');
    this.paint(`${wide || full ? 'ir:block ir:w-full' : opens || bare ? 'ir:inline-block' : 'ir:block'} ${this.flag('nowrap') ? 'ir:shrink-0' : ''} ${this.space(['maxwidth'])}`);
    // The button is made once, with its listener, and kept: a redraw puts the same one back (0053).
    const control = this.#control();
    // Its words name it, and a count writes the name again below. One a server's HTML has goes too.
    control.removeAttribute('aria-label');
    // `size` was the density until 0024 and is now the size of the words. Only `regular`, which is no size step, is still read as the density.
    const compact = this.scaleStep('density', '') === 'compact';
    const sized = this.scaleStep('size', '') !== '' && this.getAttribute('size') !== 'regular';
    control.type = this.flag('submits') ? 'submit' : this.flag('resets') ? 'reset' : 'button';
    // A block that holds the button as a row of its list (menu, tabs) says so with `data-ir-row` before the button draws.
    const row = this.hasAttribute('data-ir-row');
    // A text button has no padding to its sides, so its words line up with the words around it. It keeps the tap height,
    // but at the compact density it is only as tall as the brand's compact height (set by the density class) or its words.
    // With reach set to words it is only as tall as its words, with room round it that keeps other targets out of reach (0048, WCAG 2.5.8).
    const words = bare && this.choice('reach', ['tap', 'words'] as const, 'tap') === 'words';
    // A button's height and padding are the brand's (issue 228): with no density step it is the brand's button height, and a
    // density step sets the height itself, so the button adds none of its own.
    const stepped = this.scaleStep('density', '') !== '';
    const field = this.flag('fieldheight') && !bare;
    // A quiet or second button may sit closer to its words than a filled one, as the brand says (`--button-quiet-padding-inline`, `--button-secondary-padding-*`).
    const emphasis = this.scaleStep('emphasis', '');
    const across = emphasis === 'quiet' ? 'ir:px-ir-button-x-quiet' : emphasis === 'secondary' ? 'ir:px-ir-button-x-secondary' : 'ir:px-ir-button-x';
    // A step of room above and below takes the place of the brand's, such as for words on two lines. The least height stays.
    const down = !bare && this.hasAttribute('paddingblock') ? this.looks(['paddingblock']) : emphasis === 'secondary' ? 'ir:py-ir-button-y-secondary' : 'ir:py-ir-button-y';
    // A button drawn as words alone has no room of its own. A step of room at the sides or above and below gives it some.
    const given = this.looks(['paddinginline', 'paddingblock']);
    // With padded, a text button takes the room the brand's buttons have, so only its look is a link's.
    const plain = bare && !this.flag('padded');
    const room = plain && given !== '' && !field ? given : field ? `ir:min-h-ir-field ${across} ${down}` : plain ? `${NAV_ITEM} ${words ? 'ir:ir-words-target' : compact ? '' : 'ir:min-h-ir-tap ir:py-ir-2'}` : compact ? `ir:px-ir-button-x-compact ${down}` : stepped ? `${across} ${down}` : `ir:min-h-ir-button ${across} ${down}`;
    const look = `${sized ? this.looks(['size']) : ''} ${this.looks(['weight', 'tone', 'wash', 'outline', 'face', 'tracking', 'shadow', 'leading', 'controlsize', 'round'])} ${this.letterCase()} ${ownToneClass(this.scaleStep('wash', ''))} ${inherits(this, emphasis)} ${bare ? '' : this.looks(['paddinginline'])}`;
    // `align: start` sets the words at the start of the button, as a row of a list reads, and `gap` is the room between the icon and the words.
    const frame = (sized ? BUTTON_FRAME : BUTTON_LOOK).replace('ir:justify-center', this.choice('align', ['center', 'start'] as const, 'center') === 'start' ? 'ir:justify-start' : 'ir:justify-center').replace('ir:text-center', this.choice('align', ['center', 'start'] as const, 'center') === 'start' ? 'ir:text-start' : 'ir:text-center').replace('ir:text-ir-size-button', compact ? 'ir:text-(length:--button-size-compact)' : 'ir:text-ir-size-button').replace('ir:gap-ir-2', this.scaleStep('gap', '') === '' ? 'ir:gap-ir-2' : this.looks(['gap']));
    control.className = row ? `${ROW_LOOK} ir:relative ${look}` : `${frame} ir:relative ${bare ? '' : 'ir:min-w-ir-button-min'} ${wide || full || !(opens || bare) ? 'ir:w-full' : ''} ${room} ${this.emphasisClass()}${emphasis === 'secondary' && this.flag('dashed') ? ' ir-edge-dashed' : ''} ${this.flag('nowrap') ? 'ir:whitespace-nowrap' : ''} ${look}`;
    // A button drawn as a field may take a field's filled, underlined or outlined look, in the brand's field settings.
    const fieldLook = field ? this.choice('look', ['outlined', 'filled', 'underlined', ''] as const, '') : '';
    if (fieldLook !== '') control.className = `${control.className} ir-fieldbutton-${fieldLook}`;
    // With cover, an empty layer over the card it sits in presses it, as a link's does: the button is then no anchor of its own.
    if (this.flag('cover')) control.className = control.className.replace(' ir:relative ', ' ir:ir-cover ');
    // The words sit in a span of their own, so the spinner can take their place to the eye while they stay for a screen reader.
    const said = this.#words ?? document.createElement('span');
    this.setText(said, this.getAttribute('label') ?? '');
    this.#words = said;
    this.#nameByLabel(control);
    // The part this button works on, such as the field a show-password button reveals. A behaviour that opens a part says it itself.
    if (this.hasAttribute('controls')) this.pass(control, 'aria-controls', this.getAttribute('controls'));
    // An icon beside the words is hidden from a screen reader, which reads the label (0020).
    // A done button is told so, and draws the brand's check as its icon.
    const done = this.flag('done');
    const name = done ? 'check' : (this.getAttribute('icon') ?? '');
    const filled = ['', 'primary', 'danger', 'success', 'warning'].includes(this.scaleStep('emphasis', ''));
    const icon = name === '' ? undefined : stepIcon(this.#symbol(name), this.scaleStep('iconsize', ''), filled ? '' : this.scaleStep('icontone', ''));
    // The icon alone reacts to its card. The distance and timing are the brand's, and it stays still for less motion.
    if (icon !== undefined) {
      const hover = CARD_HOVER_CLASSES[this.choice('cardhover', ['none', 'nudge'] as const, 'none')];
      if (hover !== '') icon.classList.add(hover);
    }
    this.#icon = icon;
    // With iconalone the icon is all that shows: the words stay, out of sight, as the button's name for a screen reader.
    const alone = icon !== undefined && this.flag('iconalone');
    // Written out even when it is empty, as a server's document does, so the button it drew is known as the same one (issue 422).
    const chips = this.#chips();
    said.className = alone || chips !== undefined ? 'ir:sr-only' : '';
    if (alone) control.className = `${control.className.replace(/\bir:px-ir-[34]\b/g, '')} ir:px-ir-2`.replace(/\s+/g, ' ').trim();
    // A second line stands under the words, in one column with them. Icon above puts the icon over that.
    const second = descriptionOf(this);
    let column: HTMLElement = said;
    if (second !== undefined) {
      column = document.createElement('span');
      column.className = 'ir:flex ir:flex-col';
      column.append(said, second);
    }
    this.#words = column;
    const place = this.choice('iconplace', ['start', 'end', 'top'] as const, 'start');
    if (icon !== undefined && place === 'top') control.classList.add('ir:flex-col');
    const label: Node[] = [...pictures, ...(icon === undefined ? [column] : place === 'end' ? [column, icon] : [icon, column])];
    if (chips !== undefined) {
      label.push(chips);
      control.classList.add('ir:py-ir-1');
    }
    describeBy(control, second);
    // The name is the words, fuller ones if given, and not the second line, which describes it.
    const hint = this.getAttribute('hint') ?? '';
    // Beside a picture with words of its own, the button is still named by its label alone.
    if (pictures.length > 0 || second !== undefined || spokenName(this, this.getAttribute('label') ?? '') !== this.getAttribute('label')) control.setAttribute('aria-label', [this.#heard(), done ? (this.getAttribute('donelabel') ?? '') : ''].filter(one => one !== '').join(', '));
    // Quiet words or a key at the far end, such as a menu row's shortcut: part of the button, and so of its name.
    if (hint !== '') {
      const far = document.createElement('span');
      const look = this.choice('hintlook', ['words', 'key'] as const, 'words');
      far.dataset.irHint = look;
      far.className = look === 'key' ? `${KEY_LOOK} ir:ms-auto` : 'ir:ms-auto ir:text-ir-size-small';
      far.textContent = hint;
      label.push(document.createTextNode(' '), far);
    }
    const badge = this.#counted(control);
    // A real space between them, so the words read as "Columns 2" and stay part of the name (2.5.3).
    if (badge !== undefined) label.push(document.createTextNode(' '), badge);
    control.toggleAttribute('data-ir-done', done);
    // The check is only a picture, so the words for it follow the label, out of sight.
    if (done) {
      const spoken = document.createElement('span');
      spoken.className = 'ir:sr-only';
      spoken.textContent = this.getAttribute('donelabel') ?? '';
      label.push(document.createTextNode(' '), spoken);
    }
    if (opens && !alone && this.choice('arrow', ['show', 'none', 'still'] as const, 'show') !== 'none') {
      const arrow = drawIcon(this.getAttribute('arrowicon') || 'down');
      // The arrow is drawn at the brand's arrow size, which is the icon size unless the brand sets its own.
      arrow.classList.remove('ir:size-ir-icon');
      arrow.classList.add('ir:size-(--arrow-size)');
      // A still arrow keeps pointing where it did while the box is open, such as a submenu's arrow to the side.
      if (this.getAttribute('arrow') !== 'still') arrow.classList.add('ir:ir-motion-turn');
      // With no icon of its own, `icontone` is the arrow's: a muted arrow beside words in their own colour.
      if (iconName === '') stepIcon(arrow, '', this.scaleStep('icontone', ''));
      // The outset is past the button's side room, and a button of words alone has none, so it keeps its arrow where it is.
      if (!bare) arrow.classList.add('ir:-me-[var(--arrow-outset)]');
      // Given a width, the arrow rests at the far end and the words at the start.
      // Asked for at the far end, such as a submenu's chevron in a row of a menu, it goes there too.
      if (this.scaleStep('maxwidth', '') !== '' || this.scaleStep('boxwidth', '') !== '' || (this.choice('arrowplace', ['words', 'end'] as const, 'words') === 'end' && hint === '')) arrow.classList.add('ir:ms-auto');
      // The room between the words and the arrow is the brand's `--arrow-gap`. The button's own gap is already between them, so the
      // arrow adds only the difference, which is nothing while the brand keeps the default (the second space step).
      else if (this.scaleStep('gap', '') === '') arrow.classList.add(ARROW_GAP);
      this.#put(control, [...label, arrow]);
    } else this.#put(control, label);
    this.#hold.paint();
  }

  /**
   * Puts the button's parts in it, or keeps the ones it has when they are the same, as when it wakes over HTML a server drew
   * (issue 422). What the working state hides is then the parts that are on the page.
   */
  #put(control: HTMLButtonElement, parts: readonly Node[]): void {
    this.fillWith(control, parts);
    const there = (part: HTMLElement | undefined): HTMLElement | undefined => (part === undefined ? undefined : ((control.childNodes[parts.indexOf(part)] as HTMLElement | undefined) ?? part));
    this.#words = there(this.#words);
    this.#icon = there(this.#icon);
    this.#badge = there(this.#badge);
  }

  /**
   * With `field`, the button is named by the `field-label` for it and then by its own words, so a menu button shows only its
   * value and a screen reader says both, with what is seen still part of the name (WCAG 2.5.3). With no `field` nothing is
   * touched, so an id a behaviour gave the button stays.
   */
  #nameByLabel(control: HTMLButtonElement): void {
    const field = this.getAttribute('field') ?? '';
    if (field === '' && !this.#named) return;
    this.#named = field !== '';
    wireControl(control, field);
    if (field === '') control.removeAttribute('aria-labelledby');
    else control.setAttribute('aria-labelledby', `${labelId(field)} ${field}`);
  }

  /** What a screen reader says for the words shown: the fuller name if one is given, then the hint, which is seen too (2.5.3). A comma parts them, as saved HTML is held to. */
  #heard(): string {
    return [spokenName(this, this.getAttribute('label') ?? ''), this.getAttribute('hint') ?? ''].filter(one => one !== '').join(', ');
  }

  /**
   * The count after the words, in a badge (issue 356). The button is then named by its words, the count and what it counts,
   * so what is seen stays part of what is heard (WCAG 2.5.3). With no count, a count of 0 or no words for it, nothing.
   */
  #counted(control: HTMLButtonElement): HTMLElement | undefined {
    const count = this.count('badgecount');
    const said = this.getAttribute('badgelabel') ?? '';
    this.#badge = undefined;
    if (count === undefined || count === 0 || said === '') return undefined;
    const shown = new Intl.NumberFormat(this.locale()).format(count);
    const badge = document.createElement('span');
    const tone = this.scaleStep('badgetone', '');
    badge.className = `${tone === '' ? BADGE_LOOK : `${BADGE_LOOK} ir-wash-${tone}`} ${badgeSteps(() => '', 'ir:h-(--badge-height)')} ir:inline-flex ir:min-w-(--badge-height) ir:items-center ir:justify-center ir:px-ir-2`.replace(/\s+/g, ' ').trim();
    badge.textContent = shown;
    control.setAttribute('aria-label', `${this.#heard()}, ${shown} ${said}`);
    this.#badge = badge;
    return badge;
  }

  /** Drawn as its icon alone it has no room for a line of words, so a disabled one says why on request (0103). */
  protected override get reasonOnRequest(): boolean {
    if (this.getAttribute('move') === null && (this.getAttribute('icon') ?? '') === '') return super.reasonOnRequest;
    return super.reasonOnRequest || this.flag('iconalone') || ICON_FRAMES.some(one => one === this.getAttribute('iconframe'));
  }

  /** The button inside, made once with its listener and kept: a redraw puts the same one back (0053). */
  #control(): HTMLButtonElement {
    if (this.#button !== undefined && this.#button.parentElement !== this) this.inner('button');
    if (this.#button === undefined) {
      const button = this.inner('button');
      button.addEventListener('click', event => {
        // A second press while the action runs does nothing, and sends nothing if the button submits a form.
        if (this.#hold.active) {
          event.preventDefault();
          return;
        }
        const run = this.raiseAndWait('press', {});
        if (run !== undefined) this.#hold.start(run);
      });
      (button as Adds).irAdds = () => this.#adds();
      this.#button = button;
    }
    return this.#button;
  }

  /**
   * An icon alone in a frame of its own. The label is the button's name for a screen reader. A move button that `reorder` makes inert at an end of its list stays in its place, unseen, so nothing beside
   * it shifts. The brand's set has one arrow, pointing down; `up` turns it over.
   */
  #drawIconFrame(frame: (typeof ICON_FRAMES)[number], name: string, move: (typeof MOVES)[number] | undefined): void {
    this.paint(move === undefined ? 'ir:inline-block' : 'ir:inline-block ir:[&[inert]]:invisible');
    // An icon alone has nothing else to name it, so with no label it is not drawn at all.
    if ((this.getAttribute('label') ?? '') === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'label';
      return;
    }
    delete this.dataset.irMissing;
    const button = this.#control();
    button.type = this.flag('submits') ? 'submit' : this.flag('resets') ? 'reset' : 'button';
    const emphasis = this.scaleStep('emphasis', '');
    const look = this.looks(['weight', 'tone', 'wash', 'outline', 'shadow', 'round', 'controlsize', 'paddinginline', 'paddingblock']) + ` ${ownToneClass(this.scaleStep('wash', ''))} ${inherits(this, emphasis)}`;
    if (frame === 'square') {
      const bare = emphasis === 'text';
      const room = this.scaleStep('controlsize', '') === '' ? 'ir:p-ir-2' : 'ir:p-ir-1';
      button.className = `${bare ? BARE_SYMBOL : `${BUTTON_LOOK} ${this.emphasisClass()}`} ir:relative ir:min-h-ir-tap ir:min-w-ir-tap ${room} ${look}`.replace(/\s+/g, ' ').trim();
    } else {
      const compact = this.scaleStep('density', this.getAttribute('size') === 'small' || this.getAttribute('size') === 'tiny' ? 'compact' : '') === 'compact';
      button.className = `${BUTTON_LOOK} ir:relative ${compact ? 'ir:px-ir-3 ir:py-ir-2' : 'ir:min-h-ir-tap ir:px-ir-4 ir:py-ir-2'} ${this.emphasisClass()} ${look}`.replace(/\s+/g, ' ').trim();
    }
    // A tone for the symbol alone is held readable on the brand's surfaces, so it is drawn only where the button has no fill.
    const filled = ['', 'primary', 'danger', 'success', 'warning'].includes(emphasis);
    const icon = stepIcon(this.#symbol(name), this.scaleStep('iconsize', ''), filled ? '' : this.scaleStep('icontone', ''));
    if (move === 'up') icon.classList.add('ir:rotate-180');
    // The label is the button's name, as the close and icon buttons named theirs: nothing else is drawn to be read.
    button.setAttribute('aria-label', spokenName(this, this.getAttribute('label') ?? ''));
    describeBy(button, undefined);
    // A count sits over the corner of the icon: its bottom and its start are at the middle of the button, so it covers a quarter
    // of the icon at most whatever either's size, and a longer count grows away from the icon.
    const badge = this.#counted(button);
    badge?.classList.add('ir:absolute', 'ir:bottom-1/2', 'ir:start-1/2');
    this.#icon = icon;
    this.#nameByLabel(button);
    this.#put(button, [icon, ...(badge === undefined ? [] : [badge])]);
    this.#hold.paint();
  }
}

reflect(IrButton);
