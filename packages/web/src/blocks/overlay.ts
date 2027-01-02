import { inline } from './inline.ts';
import { IrBlock, reflect } from './base.ts';
import type { Stay } from './overlay-beside.ts';
import { markedFirst, tabbable } from '../behaviours/behaviour.ts';
import { earlyOpener, openedEarly } from '../early-press.ts';
import { focusBack } from './focus-back.ts';
import { deepFocus, quietFocus } from '../quiet-focus.ts';
import { rootOf } from './root.ts';
import { blurClasses, surfaceClasses } from './panel.ts';

/** Standing beside what opened it is fetched only by a page that asks for it (`place`). */
let besideLoad: Promise<typeof import('./overlay-beside.ts')> | undefined;
const loadBeside = (): Promise<typeof import('./overlay-beside.ts')> => (besideLoad ??= import('./overlay-beside.ts'));

/** The way in and out of a centred overlay, and of the page behind it. Still for a person who asked for less motion. */
const CENTRED_MOTION = 'ir:ir-motion-dialog';

/** What every overlay shares, every value a brand setting: the body face, the words' colour and the brand's backdrop. */
const FILL = 'ir:ir-motion-backdrop ir:p-0 ir:font-ir-body ir:text-ir-ink ir:backdrop:bg-ir-backdrop';

const EDGES = ['card', 'line', 'strong', 'none'] as const;

/** The edge round it, each from the brand: the card's edge and shadow, a thin line, the card's edge in the strong line colour, or none. */
const EDGE_CLASSES: Readonly<Record<(typeof EDGES)[number], string>> = {
  card: 'ir:ir-frame-card',
  line: 'ir:ir-frame-rule',
  strong: 'ir:ir-frame-strong',
  none: 'ir:border-0 ir:shadow-none',
};

const SCROLLS = ['dialog', 'body'] as const;

/** The places off an edge a window with no side may stand at besides the middle and `top`, named as a layer's slots are. */
const PLACES = ['top-start', 'top-end', 'start', 'end', 'bottom-start', 'bottom', 'bottom-end'];

/** Where focus goes as it opens: the first thing in it (the browser's own way), the first in its body or its footer, or the window itself. */
const FIRST_FOCUS = ['start', 'body', 'footer', 'window'] as const;

/**
 * Centred, as wide as its step of the panel scale (`--ir-panel`, set by `ir-panel-<step>`, the regular step when none is named),
 * and never wider or taller than the screen less the brand's fifth space on each side.
 */
const PANEL = 'ir:m-auto ir:max-h-[calc(100dvh-var(--panel-margin)*2)] ir:w-[calc(100%-var(--panel-margin)*2)] ir:max-w-[var(--ir-panel,var(--panel-regular))]';

/** With `hug` it is as wide as what it holds, centred, and never wider or taller than the screen less the brand's fifth space on each side. */
const HUG = 'ir:m-auto ir:max-h-[calc(100dvh-var(--panel-margin)*2)] ir:max-w-[calc(100vw-var(--panel-margin)*2)]';

/** At the full step it fills the whole screen, edge to edge. */
const FULL = 'ir:m-0 ir:h-dvh ir:max-h-none ir:w-full ir:max-w-none';

/**
 * On a step of the panel height scale it is that tall (`--ir-panel-height`, set by `ir-height-<step>`), never taller than the
 * screen less the room round it. Its parts stand in a column, so the footer stays at the bottom when the body is short.
 */
const TALL = 'ir:h-[min(var(--ir-panel-height),calc(100dvh-var(--panel-margin)*2))] ir:open:flex ir:open:flex-col';

/** When only the body scrolls, the overlay stands its parts in a column and the body takes the room the others leave. */
const STILL = 'ir:overflow-hidden ir:open:flex ir:open:flex-col';

const SIDES = ['end', 'start', 'bottom', 'top'] as const;
type Side = (typeof SIDES)[number];

/** Where an overlay on a side sits. Start and end turn round in a language that reads the other way. */
const SIDE_LOOK: Readonly<Record<Side, string>> = {
  end: 'ir:ms-auto ir:me-0',
  start: 'ir:me-auto ir:ms-0',
  bottom: 'ir:mt-auto ir:mb-0 ir:mx-auto',
  top: 'ir:mb-auto ir:mt-0 ir:mx-auto',
};

/** With `edgeside: page`, the edge is drawn only on the side across from the one it stands on, which faces the page. Important, since an edge with a shadow is written after these. */
const ONE_EDGE: Readonly<Record<Side, string>> = {
  end: 'ir:border-y-0! ir:border-e-0!',
  start: 'ir:border-y-0! ir:border-s-0!',
  bottom: 'ir:border-x-0! ir:border-b-0!',
  top: 'ir:border-x-0! ir:border-t-0!',
};

/** Picks out the words of the field that has focus, so typing takes their place. Anything else with focus stays as it is. */
function selectWords(focused: Element | null): void {
  if (focused instanceof HTMLTextAreaElement || (focused instanceof HTMLInputElement && !focused.matches('[type=checkbox],[type=radio],[type=range],[type=color],[type=file]'))) focused.select();
}

/** Where one that gives way moves to while another window is open over it: away from that one, by the brand's `--drawer-push`. */
const UNDER_LOOK: Readonly<Record<Side, string>> = {
  end: 'ir:ir-under-end-over!',
  start: 'ir:ir-under-start-over!',
  bottom: 'ir:data-ir-under:[translate:0_calc(var(--drawer-push)*-1)]!',
  top: 'ir:data-ir-under:[translate:0_var(--drawer-push)]!',
};

/** A centred one gives way by drawing back a little. */
const UNDER_CENTRED = 'ir:data-ir-under:[scale:0.95]!';

/** Where a slide starts from, off the edge it comes in from (`--ir-from`, read by `ir-motion-drawer`). */
const FROM_LOOK: Readonly<Record<Side, string>> = {
  end: 'ir:[--ir-from:100%] ir:rtl:[--ir-from:-100%]',
  start: 'ir:[--ir-from:-100%] ir:rtl:[--ir-from:100%]',
  bottom: 'ir:[--ir-from:0%] ir:[--ir-from-y:100%]',
  top: 'ir:[--ir-from:0%] ir:[--ir-from-y:-100%]',
};

/**
 * On a side it fills the height, as wide as its step of the panel scale (`--ir-panel`, the brand's `--drawer-width` when none is
 * named), and never wider than the screen. From the top or the bottom it fills the width and grows only as tall as `--sheet-max`.
 */
const SIDE_SIZE: Readonly<Record<Side, string>> = {
  end: 'ir:h-dvh ir:max-h-none ir:w-[min(var(--ir-panel,var(--drawer-width)),100%)]',
  start: 'ir:h-dvh ir:max-h-none ir:w-[min(var(--ir-panel,var(--drawer-width)),100%)]',
  bottom: 'ir:h-auto ir:max-h-(--sheet-max) ir:w-full',
  top: 'ir:h-auto ir:max-h-(--sheet-max) ir:w-full',
};

/** With a `round` step on a side, only the corners that face the page are rounded (`--ir-corner`, set by `ir-corner-<step>`). */
const CORNER_LOOK: Readonly<Record<Side, string>> = {
  end: 'ir:rounded-s-(--ir-corner)',
  start: 'ir:rounded-e-(--ir-corner)',
  bottom: 'ir:rounded-t-(--ir-corner)',
  top: 'ir:rounded-b-(--ir-corner)',
};

/** A window's corners where no `round` step is named: the brand's `--overlay-radius` (0326), and the card radius while it is unset. */
const OWN_ROUND = 'ir:rounded-[var(--overlay-radius,var(--radius-card))]';
/** The same for one that stands on a side: only its corners that face the page, and square while the setting is unset. */
const OWN_CORNER = 'ir:[--ir-corner:var(--overlay-radius,0px)]';

/** At the full step an overlay on any side fills the whole screen. With height fit it fills the width, as tall as what is in it. */
const SIDE_FULL = 'ir:h-dvh ir:max-h-none ir:w-full';

/** What the page behind a window is covered with: the brand's dimming, the brand's backdrop colour alone, or nothing (0184). */
const BACKDROPS = ['dim', 'solid', 'none', 'scrim', 'faint', 'deep'] as const;
const BACKDROP_CLASSES: Readonly<Record<(typeof BACKDROPS)[number], string>> = {
  dim: '',
  solid: 'ir:backdrop:bg-(--dialog-backdrop)!',
  none: 'ir:backdrop:bg-transparent!',
  scrim: 'ir:backdrop:bg-(--wash-scrim)!',
  faint: 'ir:backdrop:bg-[color-mix(in_oklab,var(--dialog-backdrop)_var(--dialog-backdrop-cover-faint),transparent)]!',
  deep: 'ir:backdrop:bg-[color-mix(in_oklab,var(--dialog-backdrop)_var(--dialog-backdrop-cover-deep),transparent)]!',
};

/** With `bare`, no surface of its own: only what it holds shows on the scrim behind it, drawn in the scrim's words colour. */
const BARE = 'ir-bare ir:ir-area ir:ir-filled ir-wash-scrim ir:bg-transparent! ir:border-0 ir:shadow-none';

/** A window that leaves the page usable is not in the browser's top layer, so it is held to the screen and layered by the product. */
const MODELESS_SIDE = 'ir:fixed ir:inset-0 ir:ir-layer-drawer';
const MODELESS = 'ir:fixed ir:inset-0 ir:ir-layer-dialog';

/** The windows that leave the page usable and are open, in each document, the last opened last: Escape closes that one first. */
const LOOSE = new WeakMap<Document, IrOverlay[]>();

const MOTIONS = ['slide', 'spring', 'fade', 'none'] as const;

/**
 * How an overlay on a side comes and goes: slide moves it in from its edge at the brand's pace, spring at the brand's spring pace,
 * fade lets it appear where it stands, and none shows it at once. Nothing moves for a person who asked for less (`ir-motion-drawer`).
 */
function sideMotion(motion: (typeof MOTIONS)[number], side: Side): string {
  if (motion === 'none') return '';
  if (motion === 'fade') return 'ir:ir-motion-drawer ir:[--ir-from:0%] ir:[--ir-from-y:0%] ir:[--ir-from-opacity:0]';
  return `ir:ir-motion-drawer ${FROM_LOOK[side]} ${motion === 'spring' ? 'ir:[--ir-pace:var(--motion-spring)]' : ''}`;
}

/** The top part holds a title and a close button. It takes the overlay's own fill, so what scrolls under it is hidden. */
const TOP = 'ir:block ir:flex-none ir:bg-inherit';
const STICKY_TOP = 'ir:sticky ir:top-0 ir:z-1';

/** The body when the whole overlay scrolls as one. */
const BODY = 'ir:block';

/**
 * The body when only the body scrolls: a region of its own, reached with the keyboard, its focus ring drawn inside it. Where no top
 * or footer stands between it and the window's edge it takes the window's corners, so the window cuts none of the ring.
 */
const SCROLL_BODY = 'ir:ir-focus-inset ir:block ir:min-h-0 ir:flex-1 ir:overflow-auto ir:[scrollbar-color:var(--color-muted)_transparent] ir:[scrollbar-width:thin]';
const BODY_AT_TOP = 'ir:rounded-t-[inherit]';
const BODY_AT_END = 'ir:rounded-b-[inherit]';

/**
 * The footer holds actions, and the fade above it, from the fill to clear and as tall as the brand's `--dialog-fade`, which shows
 * there is more to scroll. The fade hangs on the footer, not on what scrolls, so it takes no room and reaches the edge whatever the
 * body's own room is (issue 409). It goes once what scrolls is at its end, so it never covers words that cannot be scrolled to, and
 * it is not drawn in forced colours. It stays inside the ring of a body that has focus (`ir-end-fade`). When the overlay
 * scrolls as one, the footer sticks to the bottom.
 */
const FOOTER = 'ir:block ir:flex-none ir:bg-inherit ir:z-1 ir:ir-end-fade ir:data-ir-end:before:invisible ir:forced-colors:before:hidden';
const STICKY_FOOTER = 'ir:sticky ir:bottom-0';
const STILL_FOOTER = 'ir:relative';

/** An empty footer takes no room: it is only there to hold the fade, which then has the window's corners. */
const EMPTY_FOOTER = 'ir:h-0 ir:p-0! ir:rounded-b-[inherit] ir:before:rounded-b-[inherit]';

/** Where two parts meet, the room between them is the brand's third space, less than the room round the edge. */
const TOP_MEETS = 'ir:pb-ir-3!';
const BODY_UNDER_TOP = 'ir:pt-0!';
const FOOTER_MEETS = 'ir:pt-ir-3!';

/** The names of the parts, in the order they stand. Anything placed with no slot, or an unknown one, is in the body. */
const PARTS = ['top', 'body', 'footer'] as const;

/**
 * The corner part (0275): fixed to the top corner of the screen at the reading end, outside the window, as a close button on a
 * lightbox is. It is inside the dialog, so the keyboard and a screen reader have it with the rest. It is drawn on the scrim, so
 * what it holds reads whatever is behind. A window that moves is the box its fixed parts stand in, so one with a corner fades.
 */
const CORNER = 'ir-bare ir:fixed ir:top-(--space-3) ir:end-(--space-3) ir:z-2 ir:rounded-ir-control ir:ir-area ir:ir-filled ir-wash-scrim';
type Part = (typeof PARTS)[number];

/**
 * `ir-overlay`: the browser's own modal window. Props: `open` (the overlay stack sets it), `width` (a step of the panel scale),
 * `height` (a step of the panel height scale), `size` (a step of the size scale, for its words), `padding` (a step of the space scale, or
 * one per screen), `round` (a step of the radius scale), `edge` (`card`, `line`, `strong` or `none`), `edgeside` (`all` or `page`), `backdropblur` (a step of the blur
 * scale), `labelledby` (the id of the heading inside that names it), `hug` (as wide as what it holds), `scrolling` (`dialog` or `body`),
 * `resettabs`, `side` (`end`, `start`, `bottom` or `top`), `motion` (`slide`, `spring`, `fade` or `none`, with a side), `place` (`center`, `top`, or an edge or corner such as `bottom-end`, with no side), `surface` (a step of
 * the surface scale), `alert` (an alert window, role `alertdialog`), `describedby` (the id of the words inside that describe it),
 * `firstfocus` (`start`, `body`, `footer` or `window`), `selectfirst` and `stacking`, which only the overlay stack reads. Text slot: `label`. Slots: `top`,
 * `body` and `footer`. Event: `close`.
 *
 * With `modal` false the page behind stays usable: it is shown, not made modal, and Escape anywhere closes it. With `bare` it has
 * no surface of its own, on a `scrim` backdrop. With `giveway` it moves aside while another window is open over it (0200), and with `drawback` too it draws back smaller.
 *
 * Its control is one `<dialog>`, made once and kept (0053), holding three parts made once: the top, the body and the footer. What the
 * page puts in each slot goes in its part. It does only what the browser does: `showModal()` keeps the page behind out of reach, and
 * Escape closes it. It traps no focus, closes on no press outside, and keeps no open state of its own: those are behaviours and the stack.
 *
 * - **Scrolling.** With `scrolling` left out or `dialog`, the whole window scrolls, and the top and the footer stick to its top and
 *   bottom. With `body`, only the body scrolls: it is a region named as the window is, which the Tab key reaches and the arrow keys
 *   scroll. Either way a fade at the end of what scrolls shows there is more, tied to that part's own scroll, until it is at its end.
 * - **Empty parts take no room.** A top with nothing in it is hidden. An empty footer stays with no height, to hold the fade.
 * - **Shared padding.** Each part takes the padding step all round (the brand's fourth space when none is named), and the brand's third
 *   where two parts meet.
 * - **The tab reset.** With `resettabs`, each time it opens, before it shows, it sends `ir-first` (a plain event that does not bubble) to
 *   every element inside whose role is `tablist`. Whatever draws a set of tabs answers by going back to its first tab, so the overlay
 *   needs to know nothing else about it.
 * - **A side.** With `side`, it is a panel against that edge of the screen, full height on a side and as tall as the brand allows at the
 *   top or the bottom, coming in by `motion`, with only the corners that face the page rounded by `round`. With `surface`, it is drawn
 *   on that step of the surface scale; `inverse` keeps the brand's inverse accent, cards and edges inside it (0047).
 *
 * - **What it is and what describes it.** With `alert` it is an alert window (`role="alertdialog"`), for a question that must be answered.
 *   With `describedby`, the words inside it that the handle names describe it, once they are drawn.
 * - **First focus.** As it opens the browser puts focus on the first thing in it. With `firstfocus` set to `body` or `footer`, focus goes to
 *   the first thing to press in that part instead, and with `window` to the window itself, which can then take focus.
 *
 * As it closes, focus goes back to what opened it. When that is gone or out of sight, such as an item of a closed menu, it goes
 * to the button that showed it, or else to the nearest thing still there (WCAG 2.4.3).
 *
 * `open` is read when it changes: true calls `showModal()`, false calls `close()`. When the browser closes it while `open` is still
 * true, it raises `close`, and the stack takes it off. A redraw for any other setting never opens or closes it.
 * An `id` or `aria-*` set on the block, such as `aria-labelledby` pointing at a heading inside it, goes to the `<dialog>`.
 */
export class IrOverlay extends IrBlock {
  // It follows the page while it is on it, and lets go when it leaves, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['open', 'width', 'height', 'size', 'padding', 'round', 'edge', 'edgeside', 'selectfirst', 'backdropblur', 'label', 'labelledby', 'stacking', 'hug', 'scrolling', 'resettabs', 'side', 'motion', 'surface', 'alert', 'describedby', 'firstfocus', 'shadow', 'footerbar', 'place', 'float', 'backdrop', 'modal', 'bare', 'giveway', 'drawback', 'toppaddingend', 'toppaddinginlineend'] as const;

  declare open: string;
  declare width: string;
  declare height: string;
  declare size: string;
  declare padding: string;
  declare round: string;
  declare edge: string;
  declare edgeside: string;
  declare backdropblur: string;
  declare label: string;
  declare labelledby: string;
  declare hug: string;
  declare scrolling: string;
  declare resettabs: string;
  declare side: string;
  declare motion: string;
  declare surface: string;
  declare alert: string;
  declare describedby: string;
  declare firstfocus: string;
  declare selectfirst: string;
  declare footerbar: string;

  /** The dialog the close listener is on. */
  #heard: HTMLDialogElement | undefined;
  /** The three parts, made once with the dialog and kept. */
  #parts: Record<Part, HTMLElement> | undefined;
  /** The value of `open` last acted on. Unset until the block is first on the page, and again once it leaves. */
  #acted: boolean | undefined;
  /** With `place` beside: what opened it, and what keeps it beside that while it is open. */
  #opener: Element | null = null;
  #stay: Stay | undefined;
  /** Puts focus back where it was before the window opened, or near it. */
  #back: (() => void) | undefined;
  /** Set when the block closes the dialog only because it left the page, so that close is not raised. */
  #quiet = false;
  /** Whether the dialog's description came from `describedby` last time, so it is taken off when `describedby` goes. */
  #described = false;
  /** Whether the dialog's name came from `labelledby` last time, so it is taken off when `labelledby` goes. */
  #labelled = false;
  /** Watches the block and its parts for what the page places, so each block goes in the part its slot names. */
  #watch: MutationObserver | undefined;

  disconnectedCallback(): void {
    this.#acted = undefined;
    this.#leaveSide();
    this.#loose(false);
    const dialog = this.#heard;
    // A modal dialog taken off the page would come back shown but not modal, so it is closed, without telling the page.
    if (dialog?.open === true) {
      this.#quiet = true;
      dialog.close();
    }
  }

  /** Makes the three parts once, inside the dialog, and starts watching for what is placed. */
  #build(dialog: HTMLDialogElement): Record<Part, HTMLElement> {
    // A server's page has the parts already, with what they hold: they are kept, so focus and scroll in them stay (issue 410).
    const drawn = (name: Part): HTMLElement | undefined => [...dialog.children].find((one): one is HTMLElement => one instanceof HTMLElement && one.dataset.irPart === name);
    const made = (name: Part): HTMLElement => drawn(name) ?? document.createElement('div');
    const parts = { top: made('top'), body: made('body'), footer: made('footer') };
    for (const name of PARTS) parts[name].dataset.irPart = name;
    // A server's page has its corner already, when it has one. It is made only for a page that places something in it.
    this.#corner = [...dialog.children].find((one): one is HTMLElement => one instanceof HTMLElement && one.dataset.irPart === 'corner');
    // What the page put in the block was moved into the dialog by `wrap`; it goes to its part below.
    const placed = [...dialog.childNodes].filter(node => !Object.values(parts).includes(node as HTMLElement) && node !== this.#corner);
    for (const name of PARTS) if (parts[name].parentNode !== dialog) dialog.append(parts[name]);
    for (const node of placed) this.#put(node, parts, dialog);
    dialog.addEventListener('close', () => {
      this.#leaveSide();
      this.#loose(false);
      this.#makeWay(false);
      dialog.removeAttribute('data-ir-under');
      if (this.#quiet) {
        this.#quiet = false;
        return;
      }
      // After the page has answered too, such as a menu that closes as its item opens this window.
      const back = this.#back;
      this.#back = undefined;
      if (back !== undefined) queueMicrotask(back);
      if (this.flag('open')) this.raise('close', {});
    });
    // The fade at the end goes once the part that scrolls is scrolled to its end.
    dialog.addEventListener('scroll', this.#atEnd, { passive: true });
    parts.body.addEventListener('scroll', this.#atEnd, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const sizes = new ResizeObserver(this.#atEnd);
      sizes.observe(dialog);
      sizes.observe(parts.body);
    }
    if (typeof MutationObserver === 'function') {
      this.#watch = new MutationObserver(() => this.#route());
      this.#watch.observe(this, { childList: true });
      for (const name of PARTS) this.#watch.observe(parts[name], { childList: true });
    }
    return parts;
  }

  #corner: HTMLElement | undefined;

  /** Puts a placed node in the corner when its slot says so, and else in its part. */
  #put(node: Node, parts: Record<Part, HTMLElement>, dialog: HTMLDialogElement): void {
    if (!(node instanceof HTMLElement) || node.dataset.irSlot !== 'corner') {
      parts[this.#partOf(node)].append(node);
      return;
    }
    if (this.#corner === undefined) {
      this.#corner = document.createElement('div');
      this.#corner.dataset.irPart = 'corner';
    }
    if (this.#corner.parentNode !== dialog) dialog.append(this.#corner);
    this.#corner.append(node);
  }

  /** The part a placed node belongs in, by the slot it came from. A text node or a marker stays in the body. */
  #partOf(node: Node): Part {
    const slot = node instanceof HTMLElement ? node.dataset.irSlot : undefined;
    return slot === 'top' || slot === 'footer' ? slot : 'body';
  }

  /**
   * Puts each placed block in the part its slot names, keeping their order, and dresses the parts for what they hold. A block the
   * page placed beside the dialog, or in the part of a slot next to its own, is moved: to the start of its part when it came from an
   * earlier part, else to the end.
   */
  #route(): void {
    const parts = this.#parts;
    const dialog = this.#heard;
    if (parts === undefined || dialog === undefined) return;
    for (const node of [...this.childNodes]) if (node !== dialog) this.#put(node, parts, dialog);
    PARTS.forEach((name, at) => {
      for (const node of [...parts[name].childNodes]) {
        if (!(node instanceof HTMLElement)) continue;
        const want = this.#partOf(node);
        if (want === name) continue;
        if (PARTS.indexOf(want) > at) parts[want].prepend(node);
        else parts[want].append(node);
      }
    });
    this.#dressParts();
  }

  /** Marks the footer, which holds the fade, `data-ir-end` when there is nothing more to scroll to, so the fade goes. */
  readonly #atEnd = (): void => {
    const parts = this.#parts;
    const dialog = this.#heard;
    if (parts === undefined || dialog === undefined) return;
    const scroller = this.choice('scrolling', SCROLLS, 'dialog') === 'body' ? parts.body : dialog;
    // A closed window has no size, so it is at its end. Asking the browser would have it lay the page out to say so.
    const end = !dialog.open || scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 1;
    parts.footer.toggleAttribute('data-ir-end', end);
  };

  /** Draws the top, the body and the footer for the way the overlay scrolls, with the shared padding and nothing for an empty part. */
  #dressParts(): void {
    const parts = this.#parts;
    if (parts === undefined) return;
    const scrollsBody = this.choice('scrolling', SCROLLS, 'dialog') === 'body';
    const tall = this.#tall() !== '';
    const room = this.space(['padding']) || 'ir:p-ir-4';
    const topShown = parts.top.childElementCount > 0;
    const footerEmpty = parts.footer.childElementCount === 0;
    // With no padding there is nothing to take less of where two parts meet.
    const none = this.getAttribute('padding') === '0';
    // A window with no surface has nothing to hide what scrolls under a part that stays, so its parts scroll with it.
    const bare = this.flag('bare');
    parts.top.hidden = !topShown;
    // The top's own room below it and at the end of its lines, such as beside a close button, in place of the shared step.
    const below = this.scaleStep('toppaddingend', '');
    const after = this.scaleStep('toppaddinginlineend', '');
    parts.top.className = `${TOP} ${scrollsBody || bare ? '' : STICKY_TOP} ${room} ${none || below !== '' ? '' : TOP_MEETS} ${below === '' ? '' : `ir-paddingend-${below}`} ${after === '' ? '' : `ir-paddinginlineend-${after}`}`.replace(/\s+/g, ' ').trim();
    const body = parts.body;
    body.className = `${scrollsBody ? `${SCROLL_BODY} ${topShown ? '' : BODY_AT_TOP} ${footerEmpty ? BODY_AT_END : ''}` : BODY} ${room} ${topShown && !none ? BODY_UNDER_TOP : ''} ${tall && !scrollsBody ? 'ir:grow' : ''}`.replace(/\s+/g, ' ').trim();
    if (scrollsBody) {
      // A body that scrolls on its own is a region a person can reach with the keyboard, named as the window is.
      body.tabIndex = 0;
      body.setAttribute('role', 'region');
      const labelledby = this.#heard?.getAttribute('aria-labelledby') ?? null;
      this.pass(body, 'aria-labelledby', labelledby);
      this.pass(body, 'aria-label', labelledby === null ? this.getAttribute('label') : null);
    } else {
      for (const name of ['tabindex', 'role', 'aria-labelledby', 'aria-label']) body.removeAttribute(name);
    }
    // With footerbar the footer is a bar of its own: the brand's footer surface under a thin line, with the room all round.
    const bar = this.flag('footerbar') ? 'ir:border-t-(length:--rule-width) ir:border-solid ir:border-ir-line ir:bg-(--footer-surface)! ir:before:mb-(--rule-width)' : none ? '' : FOOTER_MEETS;
    parts.footer.className = `${FOOTER} ${scrollsBody ? STILL_FOOTER : bare ? '' : STICKY_FOOTER} ${bare ? 'ir:before:hidden' : ''} ${footerEmpty ? EMPTY_FOOTER : `${room} ${bar}`}`.replace(/\s+/g, ' ').trim();
    const corner = this.#corner;
    if (corner !== undefined) {
      corner.hidden = corner.childElementCount === 0;
      corner.className = corner.hidden ? '' : CORNER;
      this.#heard?.classList.toggle('ir:translate-none!', !corner.hidden);
      this.#heard?.classList.toggle('ir:scale-none!', !corner.hidden);
    }
    this.#atEnd();
  }

  /** The classes for a height step, on a centred overlay that is not full width. */
  #tall(): string {
    const width = this.scaleStep('width', '');
    const side = this.getAttribute('side');
    // A side drawer fills the height; a sheet from the top or the bottom may rest at a height step.
    if (width === 'full' || side === 'start' || side === 'end') return '';
    const height = this.scaleStep('height', '');
    return height === '' || height === 'fit' ? '' : `ir-height-${height} ${TALL}`;
  }

  /** Where it stands off an edge: near the top, or a side that floats, by the brand's panel margin (0184). */
  #float(dialog: HTMLElement): void {
    const side = this.getAttribute('side');
    const float = side !== null && this.flag('float') && this.scaleStep('width', '') !== 'full';
    const room = 'calc(100dvh - var(--panel-margin) * 2)';
    const tall = side === 'start' || side === 'end';
    const fit = this.scaleStep('height', '') === 'fit';
    const place = side === null && this.scaleStep('width', '') !== 'full' ? (this.getAttribute('place') ?? '') : '';
    // A named place keeps the brand's panel margin from its edges. The middle of an edge keeps the browser's own margin along it.
    const stands = PLACES.includes(place) ? place : '';
    const edge = (named: string): string => (stands === '' ? '' : stands.includes(named) ? 'var(--panel-margin)' : 'auto');
    inline(dialog, {
      // Near the top (`place`), the brand's `--dialog-top` below the edge.
      'margin-top': place === 'top' ? 'var(--dialog-top)' : edge('top'),
      'margin-bottom': edge('bottom'),
      'margin-inline-start': edge('start'),
      'margin-inline-end': edge('end'),
      inset: float ? 'var(--panel-margin)' : '',
      'max-inline-size': float ? 'calc(100% - var(--panel-margin) * 2)' : '',
      'block-size': float && tall && !fit ? room : '',
      'max-block-size': float && fit ? (tall ? room : `min(var(--sheet-max), ${room})`) : '',
    });
  }

  /** The classes that place and size it: centred, hugging what it holds, full, or against a side. */
  #placed(): string {
    const width = this.scaleStep('width', '');
    const full = width === 'full';
    const side = SIDES.find(one => one === this.getAttribute('side'));
    const round = full ? '' : this.scaleStep('round', '');
    if (side !== undefined) {
      const float = this.flag('float') && !full;
      const fit = this.scaleStep('height', '') === 'fit';
      const corners = float ? (round === '' ? OWN_ROUND : `ir-round-${round}`) : `${round === '' ? OWN_CORNER : `ir-corner-${round}`} ${CORNER_LOOK[side]}`;
      const across = side === 'top' || side === 'bottom';
      let own = SIDE_SIZE[side];
      // A width step narrows a sheet from the top or the bottom, which then stands in the middle of its edge.
      if (across && width !== '') own = own.replace('ir:w-full', 'ir:w-[min(var(--ir-panel),100%)]');
      // A sheet is as tall as what is in it with fit, and never taller than the brand allows. With another step it rests at that height.
      if (across && fit) own = own.replace('ir:h-auto', 'ir:h-fit');
      const sized = full ? SIDE_FULL : `${own} ${width === '' ? '' : `ir-panel-${width}`} ${corners}`;
      // As tall as what is in it, and never taller than the screen.
      const size = fit ? sized.replace('ir:h-dvh ir:max-h-none', 'ir:h-fit ir:max-h-dvh') : sized;
      const tall = across && !full ? this.#tall().replace('ir:h-[min(var(--ir-panel-height),calc(100dvh-var(--panel-margin)*2))]', 'ir:h-[min(var(--ir-panel-height),100dvh)]! ir:max-h-dvh!') : '';
      // Moved aside, and with `drawback` drawn back a little too, as a sheet under another is.
      const under = this.flag('giveway') ? `${UNDER_LOOK[side]} ${this.flag('drawback') ? UNDER_CENTRED : ''}` : '';
      // The auto margin across a sheet is for one narrowed by a width step; at the full width there is none to share.
      return `ir:m-0 ${size} ir:max-w-none ${sideMotion(this.choice('motion', MOTIONS, 'slide'), side)} ${SIDE_LOOK[side]} ${this.getAttribute('edgeside') === 'page' && !float ? ONE_EDGE[side] : ''} ${tall} ${under}`;
    }
    const under = this.flag('giveway') ? UNDER_CENTRED : '';
    if (full) return `${CENTRED_MOTION} ${FULL} ${under}`;
    const box = this.flag('hug') && width === '' ? HUG : PANEL;
    return `${CENTRED_MOTION} ${box} ${round === '' ? OWN_ROUND : `ir-round-${round}`} ${width === '' ? '' : `ir-panel-${width}`} ${this.#tall()} ${under}`;
  }

  /** Whether it is to stand beside what opened it: only a window with no side, and not one that fills the screen. */
  #wantsBeside(): boolean {
    return this.getAttribute('place') === 'beside' && this.getAttribute('side') === null && this.scaleStep('width', '') !== 'full';
  }

  #standBeside(dialog: HTMLDialogElement): void {
    if (!this.#wantsBeside()) return;
    void loadBeside().then(({ standBeside }) => {
      const opener = this.#opener;
      if (this.#stay === undefined && dialog.open && opener !== null && opener !== dialog.ownerDocument.body) this.#stay = standBeside(dialog, opener);
    });
  }

  #leaveSide(): void {
    this.#stay?.end();
    this.#stay = undefined;
  }

  /** Whether it leaves the page behind usable. */
  #modeless(): boolean {
    return this.getAttribute('modal') === 'false';
  }

  /** The windows this one moved aside as it opened, which it puts back as it closes. */
  #gave: HTMLDialogElement[] = [];

  /** As it opens, every open window that gives way moves aside; as it closes, the ones it moved come back. */
  #makeWay(open: boolean): void {
    if (!open) {
      for (const one of this.#gave) one.removeAttribute('data-ir-under');
      this.#gave = [];
      return;
    }
    for (const one of rootOf(this).querySelectorAll<IrOverlay>('ir-overlay[giveway]')) {
      const dialog = one.#heard;
      if (one === this || dialog === undefined || !dialog.open || !one.flag('giveway') || dialog.hasAttribute('data-ir-under')) continue;
      dialog.setAttribute('data-ir-under', '');
      this.#gave.push(dialog);
    }
  }

  /**
   * Escape anywhere on the page puts away the newest window that leaves the page usable, so what it covers can always be seen
   * (WCAG 2.4.11). It is asked as the browser asks a modal window: a cancel a behaviour may hold.
   */
  readonly #onEscape = (event: KeyboardEvent): void => {
    const dialog = this.#heard;
    if (dialog === undefined || event.key !== 'Escape' || event.defaultPrevented || !dialog.open) return;
    const at = event.target instanceof Element ? event.target : null;
    // A modal window, or a box in the top layer, has the key first.
    if (at?.closest('[popover], dialog:not([data-ir-modeless])') != null) return;
    const all = (LOOSE.get(dialog.ownerDocument) ?? []).filter(one => one.isConnected);
    const holding = all.find(one => one.#heard !== undefined && at !== null && one.#heard.contains(at));
    if ((holding ?? all[all.length - 1]) !== this) return;
    event.preventDefault();
    if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) this.#close(dialog);
  };

  /** Keeps the list of open windows that leave the page usable, and hears Escape for this one while it is on it. */
  #loose(on: boolean): void {
    const doc = this.ownerDocument;
    const all = (LOOSE.get(doc) ?? []).filter(one => one !== this);
    LOOSE.set(doc, on ? [...all, this] : all);
    doc.removeEventListener('keydown', this.#onEscape);
    if (on) doc.addEventListener('keydown', this.#onEscape);
  }

  /** Closes the dialog. One that leaves the page usable takes focus back only when it still holds it, so a person is never moved. */
  #close(dialog: HTMLDialogElement): void {
    if (this.#modeless()) {
      const at = deepFocus(dialog.ownerDocument);
      if (at !== null && at !== dialog.ownerDocument.body && !dialog.contains(at)) this.#back = undefined;
    }
    dialog.close();
  }

  /** Before it opens, every set of tabs inside goes back to its first tab, when `resettabs` asks. */
  #resetTabs(dialog: HTMLDialogElement): void {
    if (!this.flag('resettabs')) return;
    for (const list of dialog.querySelectorAll('[role=tablist]')) list.dispatchEvent(new Event('ir-first'));
  }

  /** Ties the window to the words that describe it, while they are drawn. Words left out leave it undescribed. */
  #describe(dialog: HTMLDialogElement): void {
    const id = this.getAttribute('describedby');
    // One set on the block as aria-describedby is left be, as for labelledby.
    if (id === null && !this.#described) return;
    const there = id !== null && id !== '' && [...dialog.querySelectorAll('[id]')].some(one => one.id === id);
    this.pass(dialog, 'aria-describedby', there ? id : null);
    this.#described = id !== null;
  }

  /** Moves focus, as it opens, to the part `firstfocus` names, or to the window itself. Left out, the browser's own first focus stays. */
  #focusFirst(dialog: HTMLDialogElement): void {
    const first = this.choice('firstfocus', FIRST_FOCUS, 'start');
    // A node inside marked `focusfirst` takes the browser's own first focus (0201).
    if (first === 'start') return markedFirst(dialog)?.focus();
    if (first === 'window') {
      dialog.tabIndex = -1;
      dialog.focus();
      return;
    }
    const part = this.#parts?.[first];
    if (part !== undefined) tabbable(part)[0]?.focus();
  }

  /** The shadow under it when a page names no step: the brand's drawer shadow on a side, its dialog shadow otherwise. A named edge draws its own. */
  #ownShadow(): string {
    if (this.choice('edge', EDGES, 'card') !== 'card') return '';
    return SIDES.some(one => one === this.getAttribute('side')) ? 'ir:[--ir-shadow:var(--drawer-shadow)]' : 'ir:[--ir-shadow:var(--dialog-shadow)]';
  }

  protected override update(): void {
    // The block takes no room in the page. Only the dialog shows, and only while it is open.
    this.paint('ir:contents');
    const dialog = this.wrap('dialog');
    if (this.#heard !== dialog) {
      this.#heard = dialog;
      // A window the page drawer made is named and described by its settings and its behaviours, which come after this. Nothing else is
      // believed, or the part that scrolls would take the wrong name from it (0170).
      if (this.hasAttribute('data-ir-made')) for (const name of dialog.open ? ['aria-labelledby', 'aria-describedby'] : ['aria-labelledby', 'aria-describedby', 'tabindex']) dialog.removeAttribute(name);
      this.#parts = this.#build(dialog);
    }

    const scrollsBody = this.choice('scrolling', SCROLLS, 'dialog') === 'body';
    const bare = this.flag('bare');
    const fill = bare ? BARE : surfaceClasses(this.scaleStep('surface', ''), 'ir:bg-ir-overlay');
    const modeless = this.#modeless();
    const loose = modeless ? (SIDES.some(one => one === this.getAttribute('side')) ? MODELESS_SIDE : MODELESS) : '';
    this.#float(dialog);
    dialog.className = [bare ? '' : EDGE_CLASSES[this.choice('edge', EDGES, 'card')], loose, FILL, fill, scrollsBody ? STILL : 'ir:overflow-auto', this.#placed(), this.space(['size']) || 'ir:text-ir-size-body', this.space(['shadow']) || this.#ownShadow(), blurClasses(this.scaleStep('backdropblur', '')), BACKDROP_CLASSES[this.choice('backdrop', BACKDROPS, 'dim')]]
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    this.pass(dialog, 'aria-label', this.getAttribute('label'));
    // `labelledby` is the id of the heading inside that names it, given by its handle. One set on the block as aria-labelledby is left be.
    const labelledby = this.getAttribute('labelledby');
    if (labelledby !== null || this.#labelled) this.pass(dialog, 'aria-labelledby', labelledby);
    this.#labelled = labelledby !== null;
    this.pass(dialog, 'role', this.flag('alert') ? 'alertdialog' : null);
    dialog.toggleAttribute('data-ir-modeless', modeless);
    if (this.getAttribute('firstfocus') !== 'window') dialog.removeAttribute('tabindex');
    this.#route();
    this.#describe(dialog);
    // What describes it may be drawn after the window is, so it is looked for again a moment later.
    queueMicrotask(() => this.#describe(dialog));

    // Fetched as the window is first drawn, so it is there by the time it opens.
    if (this.#wantsBeside()) void loadBeside();
    // Drawing it again takes off where it stands, so it is placed again.
    this.#stay?.place();

    const wanted = this.flag('open');
    if (!this.isConnected || wanted === this.#acted) return;
    // Opened by a press before the runtime arrived, it stays as it is until the stack says so (issue 410).
    if (!wanted && openedEarly(dialog)) return;
    this.#acted = wanted;
    if (wanted && !dialog.open) {
      this.#resetTabs(dialog);
      this.#describe(dialog);
      this.#opener = deepFocus(dialog.ownerDocument);
      this.#back = focusBack(this.#opener, dialog);
      if (modeless) {
        dialog.show();
        this.#loose(true);
      } else dialog.showModal();
      this.#makeWay(true);
      this.#focusFirst(dialog);
      if (this.flag('selectfirst')) selectWords(deepFocus(dialog.ownerDocument));
      quietFocus(dialog.ownerDocument);
      this.#atEnd();
      this.#standBeside(dialog);
    } else if (wanted) this.#back = focusBack(earlyOpener(dialog), dialog);
    else if (dialog.open) this.#close(dialog);
  }
}

reflect(IrOverlay);
