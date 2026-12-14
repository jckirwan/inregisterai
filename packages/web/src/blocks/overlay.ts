import { IrBlock, reflect } from './base.ts';
import { blurClasses } from './panel.ts';

/**
 * The surface, every value a brand setting: the brand's motion in and out (still for a person who asked for less), the card's
 * edge and shadow, the overlay colour, the body face and size, and the brand's backdrop behind it.
 */
const SURFACE =
  'ir:ir-motion-backdrop ir:ir-motion-dialog ir:ir-frame-card ir:overflow-auto ir:bg-ir-overlay ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink ir:backdrop:bg-ir-backdrop';

/**
 * Centred, as wide as its step of the panel scale (`--ir-panel`, set by `ir-panel-<step>`, the regular step when none is named),
 * and never wider or taller than the screen less the brand's fifth space on each side.
 */
const PANEL = 'ir:m-auto ir:max-h-[calc(100dvh-var(--space-5)*2)] ir:w-[calc(100%-var(--space-5)*2)] ir:max-w-[var(--ir-panel,var(--panel-regular))]';

/** With `hug` it is as wide as what it holds, centred, and never wider or taller than the screen less the brand's fifth space on each side. */
const HUG = 'ir:m-auto ir:max-h-[calc(100dvh-var(--space-5)*2)] ir:max-w-[calc(100vw-var(--space-5)*2)]';

/** At the full step it fills the whole screen, edge to edge. */
const FULL = 'ir:m-0 ir:h-dvh ir:max-h-none ir:w-full ir:max-w-none';

/**
 * `ir-overlay`: the browser's own modal window. Props: `open`, `width` (a step of the panel scale), `padding` (a step of the space
 * scale, or one per screen), `round` (a step of the radius scale), `backdropblur` (a step of the blur scale), `labelledby` (the
 * id of the heading inside that names it), `hug` (as wide as what it holds, for a picture) and `stacking`, which only the overlay stack reads. Text slot: `label`.
 * In a page, the overlay stack sets `open` (0053): the overlay registers by its handle, and asks the stack to close itself.
 * Slot: `body` (its children). Event: `close`.
 *
 * Its control is one `<dialog>`, made once and kept (0053). What the page put inside the block is moved into it once. It does only
 * what the browser does: `showModal()` keeps the page behind out of reach, and Escape closes it. It traps no focus, closes on no
 * press outside, and keeps no open state of its own: those are behaviours and the overlay stack.
 *
 * `open` is read when it changes: true calls `showModal()`, false calls `close()`. When the browser closes it while `open` is still
 * true, it raises `close`, and the page or a behaviour sets `open` back. A redraw for any other setting never opens or closes it.
 * An `id` or `aria-*` set on the block, such as `aria-labelledby` pointing at a heading inside it, goes to the `<dialog>`.
 */
export class IrOverlay extends IrBlock {
  // It follows the page while it is on it, and lets go when it leaves, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['open', 'width', 'padding', 'round', 'backdropblur', 'label', 'labelledby', 'stacking', 'hug'] as const;

  declare open: string;
  declare width: string;
  declare padding: string;
  declare round: string;
  declare backdropblur: string;
  declare label: string;
  declare labelledby: string;
  declare hug: string;

  /** The dialog the close listener is on. */
  #heard: HTMLDialogElement | undefined;
  /** The value of `open` last acted on. Unset until the block is first on the page, and again once it leaves. */
  #acted: boolean | undefined;
  /** Set when the block closes the dialog only because it left the page, so that close is not raised. */
  #quiet = false;
  /** Whether the dialog's name came from `labelledby` last time, so it is taken off when `labelledby` goes. */
  #labelled = false;

  disconnectedCallback(): void {
    this.#acted = undefined;
    const dialog = this.#heard;
    // A modal dialog taken off the page would come back shown but not modal, so it is closed, without telling the page.
    if (dialog?.open === true) {
      this.#quiet = true;
      dialog.close();
    }
  }

  protected override update(): void {
    // The block takes no room in the page. Only the dialog shows, and only while it is open.
    this.paint('ir:contents');
    const dialog = this.wrap('dialog');
    if (this.#heard !== dialog) {
      this.#heard = dialog;
      dialog.addEventListener('close', () => {
        if (this.#quiet) {
          this.#quiet = false;
          return;
        }
        if (this.flag('open')) this.raise('close', {});
      });
    }

    const width = this.scaleStep('width', '');
    const full = width === 'full';
    const round = full ? '' : this.scaleStep('round', '');
    const room = this.space(['padding']) || 'ir:p-ir-4';
    const box = this.flag('hug') && width === '' ? HUG : PANEL;
    const panel = full ? FULL : `${box} ${round === '' ? 'ir:rounded-ir-card' : `ir-round-${round}`} ${width === '' ? '' : `ir-panel-${width}`}`;
    dialog.className = `${SURFACE} ${panel} ${room} ${blurClasses(this.scaleStep('backdropblur', ''))}`.replace(/\s+/g, ' ').trim();
    this.pass(dialog, 'aria-label', this.getAttribute('label'));
    // `labelledby` is the id of the heading inside that names it, given by its handle. One set on the block as aria-labelledby is left be.
    const labelledby = this.getAttribute('labelledby');
    if (labelledby !== null || this.#labelled) this.pass(dialog, 'aria-labelledby', labelledby);
    this.#labelled = labelledby !== null;

    const wanted = this.flag('open');
    if (!this.isConnected || wanted === this.#acted) return;
    this.#acted = wanted;
    if (wanted && !dialog.open) dialog.showModal();
    else if (!wanted && dialog.open) dialog.close();
  }
}

reflect(IrOverlay);
