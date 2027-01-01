import { IrBlock, reflect } from './base.ts';
import { drawIcon, withIcon } from './icons.ts';
import { nextId } from './ids.ts';
import { rootOf } from './root.ts';

/**
 * `ir-disclosure`: words that open to show more. Props: `open`, `group`, `icon`, `rank`, `arrowplace`, `look`, `region`, `keepopen`. Text slots: `summary` (required), `description`. Slot: `body` (its children).
 *
 * It draws the browser's own `<details>` and `<summary>`. So the keyboard, the screen reader and the
 * open and closed state all come from the browser, with no script. The summary is the one thing that is pressed.
 * How it looks is the brand's, as a tab's is: the size, weight, line height and letter spacing of its words, the room above and below the summary, at its sides and under what opens, the room above and at the sides of what opens, the colour and place of the arrow, and the surface, shadow, corner and joining rule of a raised stack are all `--disclosure-*` settings (0059). A page varies only whether it is open and which group it is in.
 * `group` is the browser's own `name` for a `<details>`: disclosures with the same group open one at a time.
 * `open` can be changed by the page at any time. The person opening or closing it sets it too and the block raises `change` with `{ open }`.
 * Children: `stable`.
 * With `rank` it is a heading of that rank holding a button, so a person finds each part by moving through the headings (0186).
 * `description` is a second line under the words.
 * With no summary nothing is drawn, so there is never a control with no name.
 */
/** Each section under the brand's rule, the rule of the last one its own. A brand that draws raised sections sets a surface, a shadow and a radius, and no rules. */
const SECTION = [
  'ir:ir-motion-disclosure ir:group ir:relative ir:block ir:min-w-0 ir:bg-(--disclosure-surface) ir:shadow-(--disclosure-shadow) ir:border-b-(length:--disclosure-rule-width) ir:in-[ir-disclosure:last-child]:border-b-(length:--disclosure-last-rule-width) ir:border-solid ir:border-ir-line',
  'ir:in-[ir-disclosure:first-child]:rounded-t-(--disclosure-radius) ir:in-[ir-disclosure:last-child]:rounded-b-(--disclosure-radius)',
  "ir:in-[ir-disclosure:not(:first-child)]:before:absolute ir:in-[ir-disclosure:not(:first-child)]:before:inset-x-0 ir:in-[ir-disclosure:not(:first-child)]:before:-top-px ir:in-[ir-disclosure:not(:first-child)]:before:h-(--disclosure-join-width) ir:in-[ir-disclosure:not(:first-child)]:before:bg-ir-line ir:in-[ir-disclosure:not(:first-child)]:before:content-['']",
].join(' ');
const WORDS = 'ir:text-(length:--disclosure-size) ir:leading-(--disclosure-leading,inherit) ir:tracking-(--disclosure-tracking,inherit)';
const SUMMARY = `ir:hover:[text-decoration-line:var(--disclosure-hover-line)] ir:ir-focus ir:flex ir:min-h-(--disclosure-summary-height) ir:cursor-pointer ir:list-none ir:[align-items:var(--disclosure-arrow-align)] ir:justify-between ir:gap-ir-3 ir:px-(--disclosure-padding-inline) ir:py-(--disclosure-padding-block) ir:font-ir-body ir:font-(weight:--disclosure-weight,inherit) ${WORDS} ir:text-ir-ink ir:[&::-webkit-details-marker]:hidden`;
const BODY = `ir:flex ir:flex-col ir:gap-ir-3 ir:pt-(--disclosure-body-start) ir:pb-(--disclosure-padding-end) ir:px-(--disclosure-body-inline) ir:font-ir-body ${WORDS} ir:text-ir-ink`;
// Which way the arrow points, closed and open, is the brand's. Closed it is mirrored right to left, so a right arrow points left.
const ARROW = 'ir:rotate-(--disclosure-arrow-turn) ir:rtl:-rotate-(--disclosure-arrow-turn) ir:group-open:rotate-(--disclosure-arrow-open-turn) ir:group-data-open:rotate-(--disclosure-arrow-open-turn) ir:ir-motion-turn ir:text-(color:--disclosure-icon-tone)';

/** A button in a heading fills it and takes the summary's look: the browser's own button look is taken off. */
const PRESS = `${SUMMARY} ir:w-full ir:border-0 ir:bg-transparent ir:text-start`;
/** The second line under the words. */
const DETAIL = 'ir:block ir:text-ir-size-small ir:font-(weight:--weight-regular) ir:text-ir-muted';
/** With `arrowplace` at start the arrow comes first and the words follow it. */
const ARROW_FIRST = ['ir:justify-start!'];
/** With `look` filled, the open section is filled, with room at its sides so the words are off the edge of the fill. */
const FILLED_SECTION = ['ir:rounded-ir-control', 'ir:open:bg-(--disclosure-filled-surface)', 'ir:data-open:bg-(--disclosure-filled-surface)', 'ir:open:[--color-muted:var(--color-text)]', 'ir:data-open:[--color-muted:var(--color-text)]'];
const FILLED_ROOM = ['ir:px-[max(var(--disclosure-padding-inline),var(--space-3))]!'];
/** With `look` nested, the open words take their own colour and what opens sits on its own ground. */
const NESTED_WORDS = ['ir:group-open:text-(color:--disclosure-nested-tone)', 'ir:group-data-open:text-(color:--disclosure-nested-tone)'];
const NESTED_BODY = ['ir:bg-(--disclosure-nested-surface)', 'ir:px-ir-3', 'ir:[--color-muted:var(--color-text)]'];
const LOOKS = ['plain', 'filled', 'nested', 'filled-summary'] as const;
/** With `look` filled-summary, the summary alone is filled while open, and what opens is left as it is. */
const HEAD_FILLED = ['ir:rounded-ir-control', 'ir:group-open:bg-(--disclosure-filled-surface)', 'ir:group-data-open:bg-(--disclosure-filled-surface)', 'ir:group-open:[--color-muted:var(--color-text)]', 'ir:group-data-open:[--color-muted:var(--color-text)]'];
/** One use's own turn, over the brand's two settings (0275). */
const TURNS = ['flip', 'side', 'none'] as const;
const TURN_CLASSES: Readonly<Record<(typeof TURNS)[number], readonly string[]>> = {
  flip: ['ir:[--disclosure-arrow-turn:0deg]', 'ir:[--disclosure-arrow-open-turn:180deg]'],
  side: ['ir:[--disclosure-arrow-turn:-90deg]', 'ir:[--disclosure-arrow-open-turn:0deg]'],
  none: ['ir:[--disclosure-arrow-turn:0deg]', 'ir:[--disclosure-arrow-open-turn:0deg]'],
};

const RANKS = ['2', '3', '4'] as const;

export class IrDisclosure extends IrBlock {
  static readonly observedAttributes = ['summary', 'open', 'group', 'icon', 'disabled', 'reason', 'tap', 'rank', 'description', 'arrowplace', 'look', 'region', 'keepopen', 'arrowturn', 'closedicon', 'openicon', 'arrowgap'] as const;

  declare summary: string;
  declare open: string;
  declare group: string;
  declare icon: string;
  declare rank: string;
  declare description: string;

  #details: HTMLDetailsElement | undefined;
  #words: HTMLElement | undefined;
  #applied: string | null = null;
  #arrow: Element | undefined;
  /** The words that say why the open part cannot be closed, read with its button. */
  #why: HTMLSpanElement | undefined;

  /** Builds the details once, and moves what the page put inside the block into its body. Drawn on a server, it is there already. */
  #build(): HTMLDetailsElement {
    // The server's own details is kept with what it holds, so one the reader has opened stays open. In a second one round it, the
    // body would be opened twice (issue 421).
    const drawn = [...this.children].find((child): child is HTMLDetailsElement => child.localName === 'details' && drawnAs(child, SECTION));
    const details = drawn ?? document.createElement('details');
    details.className = SECTION;
    const summary = document.createElement('summary');
    summary.className = SUMMARY;
    const words = document.createElement('span');
    const arrow = drawIcon('down');
    arrow.classList.add(...ARROW.split(' '));
    summary.append(words, arrow);
    this.#arrow = arrow;
    if (drawn === undefined) {
      const body = document.createElement('div');
      body.className = BODY;
      body.append(...this.childNodes);
      details.append(summary, body);
    } else {
      drawn.querySelector(':scope > summary')?.replaceWith(summary);
      only(drawn, summary, drawn.querySelector(':scope > div'), BODY);
      only(this, drawn);
      this.#applied = this.getAttribute('open');
    }
    // The person opening or closing it is the new setting, and the page hears of it.
    details.addEventListener('toggle', () => {
      if (details.open === this.flag('open')) return;
      // The start the page gave is kept, so a page drawn again can tell a person's choice from its own.
      if (this.dataset.irStarted === undefined) this.dataset.irStarted = this.getAttribute('open') ?? '';
      this.#applied = String(details.open);
      this.setAttribute('open', this.#applied);
      this.raise('change', { open: details.open });
    });
    this.guardChildren(() => [this.#details]);
    this.#details = details;
    this.#words = words;
    return details;
  }

  /**
   * With a `rank`, the accordion pattern of the ARIA practices: a heading of that rank holds a button that says whether the part
   * is open. A heading inside a `<summary>` is lost to some screen readers, so no `<details>` is drawn here.
   */
  #head(rank: (typeof RANKS)[number]): void {
    let box = this.#box;
    if (box === undefined) {
      const drawn = [...this.children].find((child): child is HTMLDivElement => child.localName === 'div' && drawnAs(child, SECTION));
      box = drawn ?? document.createElement('div');
      box.className = SECTION;
      const body = (drawn?.querySelector(':scope > div') as HTMLDivElement | null | undefined) ?? document.createElement('div');
      const arrow = drawIcon('down');
      arrow.classList.add(...ARROW.split(' '));
      // The button says whether it is open; this arrow keeps the brand's own turn, not that of a button that opens a box.
      arrow.setAttribute('data-ir-turn', '');
      this.#arrow = arrow;
      const words = document.createElement('span');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = PRESS;
      button.append(words, arrow);
      // Only an id a disclosure gives itself: another would tie the button to something else on the page.
      body.id = /ir-disclosure-\d+$/.test(body.id) ? body.id : nextId('ir-disclosure');
      button.setAttribute('aria-controls', body.id);
      if (drawn === undefined) {
        body.append(...this.childNodes);
        box.append(body);
      } else {
        // The heading is made anew, so only the body stays, saying nothing but what is written here.
        // The words that say why it stays open are taken over too.
        const why = drawn.querySelector<HTMLSpanElement>(':scope > span[hidden]');
        if (why !== null && this.flag('keepopen')) {
          bare(why);
          why.removeAttribute('id');
          why.hidden = true;
          why.id = nextId('ir-disclosure-why');
          this.#why = why;
        }
        only(drawn, body);
        if (this.#why !== undefined) drawn.append(this.#why);
        bare(body);
        only(this, drawn);
        drawn.removeAttribute('data-open');
        this.#applied = this.getAttribute('open');
      }
      button.addEventListener('click', () => {
        if (!this.#kept()) this.#turn(!this.#isOpen());
      });
      this.guardChildren(() => [this.#box]);
      this.#box = box;
      this.#words = words;
      this.#button = button;
      this.#body = body;
      // Drawn on a server, it is open as its setting says: a button does nothing before it wakes.
      this.#open = drawn !== undefined && this.flag('open');
    }
    let heading = this.#button!.parentElement;
    if (heading?.localName !== `h${rank}`) {
      heading?.remove();
      heading = document.createElement(`h${rank}`);
      heading.className = 'ir:m-0';
      heading.append(this.#button!);
      box.prepend(heading);
    }
  }

  #box: HTMLDivElement | undefined;
  #button: HTMLButtonElement | undefined;
  #body: HTMLDivElement | undefined;
  #open = false;

  #isOpen(): boolean {
    return this.#box === undefined ? (this.#details?.open ?? false) : this.#open;
  }

  #show(open: boolean): void {
    this.#open = open;
    this.#box!.toggleAttribute('data-open', open);
    this.#button!.setAttribute('aria-expanded', String(open));
    // A closed body is out of the way of the keyboard and a screen reader, so it has no class that would draw it.
    this.#body!.hidden = !open;
    this.#body!.className = open ? BODY : '';
    this.#dress();
    this.#keep();
  }

  /** Whether it is open and, with `keepopen`, cannot be closed by a press. */
  #kept(): boolean {
    return this.flag('keepopen') && this.#isOpen();
  }

  /** Says the open button cannot be pressed, and why. It looks no different, as the accordion pattern has it. */
  #keep(): void {
    const button = this.#button;
    if (button === undefined || this.#box === undefined || this.flag('disabled')) return;
    const kept = this.#kept();
    const reason = this.getAttribute('reason') ?? '';
    if (kept && reason !== '') {
      if (this.#why === undefined) {
        this.#why = document.createElement('span');
        this.#why.id = nextId('ir-disclosure-why');
        this.#why.hidden = true;
      }
      this.#why.textContent = reason;
      if (this.#why.parentElement !== this.#box) this.#box.append(this.#why);
    } else this.#why?.remove();
    this.pass(button, 'aria-disabled', kept ? 'true' : null);
    this.pass(button, 'aria-describedby', kept && reason !== '' ? this.#why!.id : null);
  }

  /** Draws the place of the arrow and the look, which change only classes. */
  #dress(): void {
    const section = this.#box ?? this.#details;
    const press = this.#button ?? this.#details?.querySelector(':scope > summary');
    const body = this.#body ?? this.#details?.querySelector<HTMLElement>(':scope > div');
    if (section === undefined || press === null || press === undefined) return;
    const look = this.choice('look', LOOKS, 'plain');
    const first = this.getAttribute('arrowplace') === 'start';
    for (const one of ARROW_FIRST) press.classList.toggle(one, first);
    this.#icons(press);
    const arrow = this.#arrow;
    if (arrow !== undefined && arrow.parentElement === press && (press.firstElementChild === arrow) !== first) {
      if (first) press.prepend(arrow);
      else press.append(arrow);
    }
    for (const one of FILLED_SECTION) section.classList.toggle(one, look === 'filled');
    for (const one of FILLED_ROOM) press.classList.toggle(one, look === 'filled' || look === 'filled-summary');
    for (const one of HEAD_FILLED) press.classList.toggle(one, look === 'filled-summary');
    const turn = this.getAttribute('arrowturn');
    // Two turns share a class, so all are taken off before this one's are put on.
    press.classList.remove(...TURNS.flatMap(name => TURN_CLASSES[name]));
    const own = TURNS.find(name => name === turn);
    if (own !== undefined) press.classList.add(...TURN_CLASSES[own]);
    const gap = this.scaleStep('arrowgap', '');
    for (const old of [...press.classList]) if (old.startsWith('ir-arrowgap-')) press.classList.remove(old);
    if (gap !== '') press.classList.add(`ir-arrowgap-${gap}`);
    for (const one of NESTED_WORDS) press.classList.toggle(one, look === 'nested');
    if (body === null || body === undefined || body.hidden) return;
    for (const one of FILLED_ROOM) body.classList.toggle(one, look === 'filled');
    for (const one of NESTED_BODY) body.classList.toggle(one, look === 'nested');
  }

  /** With `closedicon` and `openicon` the two stand where the arrow does, one shown at a time, and neither turns. */
  #icons(press: Element): void {
    const closed = this.getAttribute('closedicon') ?? '';
    const opened = this.getAttribute('openicon') ?? '';
    const wanted = closed === '' || opened === '' ? '' : `${closed} ${opened}`;
    let arrow = this.#arrow;
    if (arrow?.parentElement !== press || (arrow.getAttribute('data-ir-icons') ?? '') === wanted) return;
    let made: Element;
    if (wanted === '') {
      made = drawIcon('down');
      made.classList.add(...ARROW.split(' '));
      if (this.#box !== undefined) made.setAttribute('data-ir-turn', '');
    } else {
      made = document.createElement('span');
      made.className = 'ir:inline-flex ir:flex-none ir:text-(color:--disclosure-icon-tone)';
      made.setAttribute('aria-hidden', 'true');
      made.setAttribute('data-ir-icons', wanted);
      // Each in a box of its own: the box is what is shown or hidden, whatever the icon's own classes say.
      const shut = document.createElement('span');
      shut.className = 'ir:inline-flex ir:group-open:hidden ir:group-data-open:hidden';
      shut.append(drawIcon(closed));
      const open = document.createElement('span');
      open.className = 'ir:hidden ir:group-open:inline-flex ir:group-data-open:inline-flex';
      open.append(drawIcon(opened));
      made.append(shut, open);
    }
    arrow.replaceWith(made);
    this.#arrow = arrow = made;
  }

  /** A person pressed the heading's button: the new setting, told to the page, and the others of its group closed. */
  #turn(open: boolean): void {
    if (this.dataset.irStarted === undefined) this.dataset.irStarted = this.getAttribute('open') ?? '';
    // Only a part a person pressed open is uncovered with motion, never one drawn open.
    this.#box!.setAttribute('data-ir-turned', '');
    this.#show(open);
    this.#applied = String(open);
    this.setAttribute('open', this.#applied);
    this.raise('change', { open });
    const group = this.getAttribute('group');
    if (!open || group === null) return;
    for (const other of rootOf(this).querySelectorAll('ir-disclosure')) {
      if (other !== this && other.getAttribute('group') === group && other instanceof IrDisclosure && other.#box !== undefined && other.#open) other.#turn(false);
    }
  }

  /** Takes down what was drawn for the other of the two ways, with or without a rank, and puts what it held back to be moved. */
  #leave(old: HTMLElement): void {
    const held = [...(old.querySelector(':scope > div')?.childNodes ?? [])];
    this.#details = this.#box = this.#button = this.#body = this.#words = undefined;
    this.#arrow = this.#why = undefined;
    this.#applied = null;
    this.#open = false;
    // Why it is off is written again by the base after this draw.
    this.replaceChildren(...held);
  }

  protected override update(): void {
    this.paint('ir:block ir:min-w-0');
    const rank = RANKS.find(one => one === this.getAttribute('rank'));
    const old = rank === undefined ? this.#box : this.#details;
    if (old !== undefined) this.#leave(old);
    if (rank !== undefined) this.#head(rank);
    const details = this.#box ?? this.#details ?? this.#build();
    const summary = this.getAttribute('summary') ?? '';
    if (summary === '') {
      details.remove();
      this.dataset.irMissing = 'summary';
      return;
    }
    delete this.dataset.irMissing;
    if (details.parentElement !== this) this.append(details);
    const icon = this.getAttribute('icon') ?? '';
    const detail = this.getAttribute('description') ?? '';
    if (this.#words !== undefined) {
      this.pass(this.#words, 'class', icon === '' ? (detail === '' ? null : 'ir:block ir:min-w-0') : 'ir:flex ir:items-center ir:gap-ir-2');
      this.fillWith(this.#words, detail === '' ? withIcon(summary, icon, 'start') : lines(summary, detail, icon));
    }
    if (this.#box === undefined) this.pass(details, 'name', this.getAttribute('group'));
    // `open` follows the page when it changes. A person's own choice is kept when another setting changes.
    const open = this.getAttribute('open');
    if (open !== this.#applied) {
      this.#applied = open;
      if (this.#box === undefined) (details as HTMLDetailsElement).open = this.flag('open');
      else this.#show(this.flag('open'));
    } else if (this.#box !== undefined) this.#show(this.#open);
    this.#dress();
    // With `region` what opens is a region named by the words of its button, so a screen reader can move to it.
    if (this.#body !== undefined) {
      const region = this.flag('region');
      if (region && this.#button!.id === '') this.#button!.id = nextId('ir-disclosure-head');
      this.pass(this.#body, 'role', region ? 'region' : null);
      this.pass(this.#body, 'aria-labelledby', region ? this.#button!.id : null);
    }
  }
}

/** Whether a server drew this element with these classes. A look adds to them once it is dressed, so others may stand beside them. */
const drawnAs = (element: Element, classes: string): boolean => classes.split(' ').every(one => one === '' || element.classList.contains(one));

/** The words and the second line under them, after the icon when there is one. */
function lines(words: string, detail: string, icon: string): Node[] {
  const first = document.createElement('span');
  first.textContent = words;
  const second = document.createElement('span');
  second.className = DETAIL;
  second.textContent = detail;
  if (icon === '') return [first, second];
  const both = document.createElement('span');
  both.className = 'ir:block ir:min-w-0';
  both.append(first, second);
  return [drawIcon(icon), both];
}

reflect(IrDisclosure);

/** Takes off what a server's element says but its `id`: the rest is written again as it is drawn. */
function bare(element: Element): void {
  for (const name of element.getAttributeNames()) if (name !== 'id') element.removeAttribute(name);
}

/**
 * Takes out of a server's element all but what it is drawn with: `first`, and `second` when it has one, which is given its class
 * and nothing else (0170). Why it is off is the base's, and it looks after it.
 */
function only(holder: Element, first: Element, second: Element | null = null, look = ''): void {
  for (const node of [...holder.childNodes]) {
    if (node !== first && node !== second && !(node instanceof Element && node.hasAttribute('data-ir-reason'))) node.remove();
  }
  if (second === null) return;
  bare(second);
  second.removeAttribute('id');
  second.className = look;
}
