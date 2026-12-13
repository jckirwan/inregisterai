/**
 * The shared base for a box that opens beside something and closes again: a popover, a menu and the list of a combobox.
 *
 * Where the browser has the popover API, the box is a real popover. The browser then lifts it above everything else,
 * closes it when a person clicks away, and puts focus back where it was. Where the browser can also tie one box to another
 * (CSS anchor positioning), the browser places it. Elsewhere a few lines of script measure and place it. Where there is no
 * popover API at all, the box is hidden and shown in the page, just under what it hangs from.
 */

/**
 * How the box looks. Every value is a brand setting, and so is the motion it opens and closes with.
 * The box is not a card: it has its own edge and its own shadow, and no bar along its top.
 * Each block adds the padding that suits what is inside.
 */
export const PANEL_LOOK =
  'ir:ir-frame-overlay ir:ir-motion-overlay ir:m-0 ir:overflow-auto ir:rounded-ir-card ir:bg-ir-overlay ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink';

/** A box that holds a list of rows: a little padding all round, and it scrolls inside when the list is long. */
export const LIST_PANEL = 'ir:max-h-(--list-height-max) ir:p-ir-1';

/**
 * One row of a list: a menu item or a choice. Full width, with a soft fill under it when it is hovered or active.
 * The fill is a brand setting, and the keyboard ring is drawn inside the row so a scrolling list never clips it.
 */
export const ROW_LOOK =
  'ir:ir-focus-inset ir:flex ir:min-h-(--row-height) ir:w-full ir:cursor-pointer ir:items-center ir:gap-ir-2 ir:rounded-ir-control ir:border-0 ir:bg-transparent ir:px-ir-2 ir:py-ir-1 ir:text-start ir:font-ir-body ir:text-ir-size-small ir:font-normal ir:normal-case ir:tracking-normal ir:text-ir-ink ir:no-underline ir:shadow-none ir:hover:bg-ir-highlight ir:focus-visible:bg-ir-highlight';

/** Placed by the browser, under what it hangs from, and above when there is no room below. */
const ANCHORED = 'ir:my-ir-1 ir:[position-area:block-end_span-inline-end] ir:[position-try-fallbacks:flip-block]';

/** Placed by the script below, for a browser that cannot tie one box to another yet. */
const MEASURED = 'ir:inset-auto';

/** For a browser with no top layer for small boxes: the box sits just under the block, inside the page. */
const IN_PAGE = 'ir:absolute ir:top-full ir:start-0 ir:z-10 ir:mt-ir-1';

/** The box is as wide as what it hangs from, when the browser places it. */
const SAME_WIDTH = 'ir:w-[anchor-size(width)]';

/** How wide a box is when it is not the width of what it hangs from: as wide as its words, but never wider than the screen. */
const FITTED = 'ir:max-w-[min(var(--overlay-width-max),calc(100vw-var(--space-4)*2))]';

/** What an overlay needs to know about the block that holds it. */
export interface OverlayOptions {
  /** The box that opens. It must already have an id. */
  readonly panel: HTMLElement;
  /** What the box hangs from, and is placed against. */
  readonly anchor: HTMLElement;
  /** The real control that has the box's state: it says whether the box is open. */
  readonly control: () => HTMLElement | null | undefined;
  /** Whether pressing the control opens and closes the box. A combobox opens its list as you type instead. */
  readonly toggles: boolean;
  /** `auto` lets the browser close the box when a person clicks away. `manual` leaves that to the block. */
  readonly mode: 'auto' | 'manual';
  /** Makes the box exactly as wide as what it hangs from. */
  readonly sameWidth?: boolean;
  /** Classes for the box's width, when it is not the same width as what it hangs from. The default is as wide as its words. */
  readonly size?: string;
  /** Classes the block gives the box: its padding, its height and the look of what is inside. They are kept. */
  readonly look?: string;
  /** Called after the box has opened or closed, however that came about. */
  readonly changed: (open: boolean) => void;
}

/** Opens, closes and places one box. It keeps `aria-expanded` and `aria-controls` right on the control. */
export class Overlay {
  readonly #options: OverlayOptions;
  readonly #native: boolean;
  readonly #anchored: boolean;
  #open = false;
  #tied: HTMLElement | undefined;
  readonly #press = (): void => this.toggle();
  readonly #onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && this.#open) {
      event.stopPropagation();
      this.close(true);
    }
  };
  readonly #onOutside = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof Node) || this.#options.panel.contains(target)) return;
    const control = this.#options.control();
    if (control?.contains(target) === true || this.#options.anchor.contains(target)) return;
    this.close(false);
  };

  constructor(options: OverlayOptions) {
    this.#options = options;
    const { panel } = options;
    const size = options.size ?? 'ir:w-max';
    const look = options.look ?? '';
    this.#native = typeof Reflect.get(panel, 'showPopover') === 'function';
    this.#anchored = this.#native && typeof CSS !== 'undefined' && CSS.supports('anchor-name', '--ir-box');
    if (this.#native) {
      panel.setAttribute('popover', options.mode);
      const width = options.sameWidth === true ? SAME_WIDTH : `${FITTED} ${size}`;
      const place = this.#anchored ? `${ANCHORED} ${width}` : `${MEASURED} ${options.sameWidth === true ? '' : `${FITTED} ${size}`}`;
      panel.classList.add(...`${PANEL_LOOK} ${look} ${place}`.split(' ').filter(name => name !== ''));
      if (this.#anchored) {
        panel.style.setProperty('position-anchor', `--${panel.id}`);
        options.anchor.style.setProperty('anchor-name', `--${panel.id}`);
      }
      // A light dismiss, Escape and the control all end here. The block hears one change.
      panel.addEventListener('toggle', event => this.#sync((event as Event & { newState?: string }).newState === 'open'));
    } else {
      panel.classList.add(...`${PANEL_LOOK} ${look} ${IN_PAGE} ${options.sameWidth === true ? 'ir:w-full' : `${FITTED} ${size}`}`.split(' ').filter(name => name !== ''));
      panel.hidden = true;
    }
  }

  /** Whether the box is open now. */
  get isOpen(): boolean {
    return this.#open;
  }

  /** Whether the browser's own popover is in use. */
  get native(): boolean {
    return this.#native;
  }

  /** Ties the control to the box. Call it again whenever the control may have been drawn again. */
  tie(): void {
    const control = this.#options.control();
    if (control === null || control === undefined) return;
    control.setAttribute('aria-controls', this.#options.panel.id);
    control.setAttribute('aria-expanded', String(this.#open));
    if (!this.#options.toggles || control === this.#tied) return;
    if (this.#tied !== undefined) this.#tied.removeEventListener('click', this.#press);
    this.#tied = control;
    // With the popover API the browser does the toggling. Without it, a press does.
    if (this.#native) control.setAttribute('popovertarget', this.#options.panel.id);
    else control.addEventListener('click', this.#press);
  }

  open(): void {
    if (this.#open || !this.#options.panel.isConnected) return;
    const { panel } = this.#options;
    if (this.#native) {
      panel.showPopover();
      if (!this.#anchored) this.#place();
    } else panel.hidden = false;
    this.#sync(true);
  }

  /** Closes the box. With `back`, focus goes to the control, the way it does when the browser closes a popover. */
  close(back: boolean): void {
    if (!this.#open) return;
    const { panel } = this.#options;
    if (this.#native) {
      try {
        if (panel.isConnected) panel.hidePopover();
      } catch {
        // The browser had already closed it, with a click away. There is nothing left to do.
      }
    } else panel.hidden = true;
    this.#sync(false);
    if (back) this.#options.control()?.focus();
  }

  toggle(): void {
    if (this.#open) this.close(true);
    else this.open();
  }

  /** Lets go of every listener. Called when the block leaves the page. */
  dispose(): void {
    this.#listen(false);
    if (this.#tied !== undefined) this.#tied.removeEventListener('click', this.#press);
    this.#tied = undefined;
  }

  #sync(open: boolean): void {
    if (open === this.#open) return;
    this.#open = open;
    this.#options.control()?.setAttribute('aria-expanded', String(open));
    this.#listen(open);
    this.#options.changed(open);
  }

  /** Escape and a click away are heard while the box is open, unless the browser does both itself. */
  #listen(on: boolean): void {
    const page = this.#options.panel.ownerDocument;
    const scripted = !this.#native || this.#options.mode === 'manual';
    page.removeEventListener('keydown', this.#onKey, true);
    page.removeEventListener('pointerdown', this.#onOutside, true);
    if (!on) return;
    if (!scripted) return;
    page.addEventListener('keydown', this.#onKey, true);
    page.addEventListener('pointerdown', this.#onOutside, true);
  }

  /** Puts the box under what it hangs from, or above when there is no room, and keeps it on screen. */
  #place(): void {
    const { panel, anchor, sameWidth } = this.#options;
    const around = anchor.getBoundingClientRect();
    if (sameWidth === true) panel.style.setProperty('width', `${around.width}px`);
    const own = panel.getBoundingClientRect();
    const gap = 4;
    const page = panel.ownerDocument.documentElement;
    const below = around.bottom + gap;
    const top = below + own.height <= page.clientHeight || around.top - own.height - gap < 0 ? below : around.top - own.height - gap;
    const widest = page.clientWidth - own.width - gap;
    panel.style.setProperty('top', `${top}px`);
    panel.style.setProperty('left', `${Math.max(gap, Math.min(around.left, widest))}px`);
  }
}
