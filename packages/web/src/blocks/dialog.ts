import { nextId } from './ids.ts';
import { IrBlock, reflect } from './base.ts';
import { blurClasses, dressTitle } from './panel.ts';
import { blockTag } from './register.ts';

/** The surface every dialog shares. Every value is a brand setting. The dialog itself scrolls, so its top and footer can stick. */
const SURFACE = 'ir:ir-frame-card ir:ir-motion-backdrop ir:ir-motion-dialog ir:overflow-auto ir:bg-ir-overlay ir:p-0 ir:font-ir-body ir:text-ir-ink ir:backdrop:bg-ir-backdrop';

/**
 * A dialog on a step of the panel scale: centred, as wide as the step (`--ir-panel`, set by `ir-panel-<step>`, the regular
 * step when none is named), and never wider or taller than the screen less the brand's fifth space on each side.
 */
const PANEL = 'ir:m-auto ir:rounded-ir-card ir:max-h-[calc(100dvh-var(--space-5)*2)] ir:w-[calc(100%-var(--space-5)*2)] ir:max-w-[var(--ir-panel,var(--panel-regular))]';

/**
 * A dialog on a step of the panel height scale is that tall (`--ir-panel-height`, set by `ir-height-<step>`), never taller than the
 * screen less the room round it. Its parts stand in a column, so the footer stays at the bottom when the body is short.
 */
const TALL = 'ir:h-[min(var(--ir-panel-height),calc(100dvh-var(--space-5)*2))] ir:open:flex ir:open:flex-col';

/** A dialog at the full step fills the whole screen. */
const FULL = 'ir:m-0 ir:h-dvh ir:max-h-none ir:w-full ir:max-w-none';

/** The top holds the heading and the close button, and stays in view while the body scrolls under it. */
const TOP = 'ir:sticky ir:top-0 ir:z-1 ir:flex ir:items-start ir:justify-between ir:gap-ir-3 ir:bg-ir-overlay ir:px-ir-4 ir:pt-ir-4 ir:pb-ir-3';

/** The body leaves room at its end, so its last words are never under the footer's fade. */
const BODY = 'ir:flex ir:flex-col ir:gap-ir-3 ir:px-ir-4 ir:pb-ir-4';

/**
 * The footer holds the dialog's actions and stays in view at the bottom. A fade above it, from the surface colour to clear,
 * shows that there is more to scroll. It is drawn only in the room the body leaves at its end.
 */
const FOOTER =
  "ir:sticky ir:bottom-0 ir:z-1 ir:flex ir:flex-wrap ir:items-center ir:justify-end ir:gap-ir-3 ir:bg-ir-overlay ir:px-ir-4 ir:pb-ir-4 ir:pt-ir-3 ir:before:pointer-events-none ir:before:absolute ir:before:inset-x-0 ir:before:bottom-full ir:before:h-ir-4 ir:before:bg-linear-to-t ir:before:from-ir-overlay ir:before:to-transparent ir:before:content-['']";

/**
 * `ir-dialog`: a window over the page that must be dealt with before going on.
 * Props: `open`, `width` (a step of the panel scale), `height` (a step of the panel height scale), `size` (a step of the size scale,
 * for its words), `backdropblur` (a step of the blur scale, for the page behind it) and the look of its title: `titlesize`, `titleleading`, `titleface`,
 * `titlecase` and `titletracking`, handed to its heading. Text slots: `title` and `closelabel` (both required). Slots: `body` and
 * `footer`. Event: `close`. Left out, each look setting draws the dialog as it always was.
 *
 * The dialog scrolls as one. Its top, with the heading and the close button, and its footer, with its actions, stay in view while
 * the body scrolls between them, and a fade above the footer shows there is more. The footer is left out when it is empty.
 *
 * It is the browser's own `<dialog>`, opened with `showModal()`. So the browser keeps focus inside it,
 * makes the page behind it out of reach, and closes it on Escape. Its heading and its close button are the
 * `heading` and `close-button` blocks from the shared list. It makes no control of its own.
 *
 * It does not close itself for good: it raises `close`, and the page ties that to a named action that sets `open` back.
 * With no title or no close label nothing is drawn.
 */
export class IrDialog extends IrBlock {
  static readonly observedAttributes = ['open', 'width', 'height', 'size', 'backdropblur', 'titlesize', 'titleleading', 'titleface', 'titlecase', 'titletracking', 'title', 'closelabel'] as const;

  declare open: string;
  declare width: string;
  declare height: string;
  declare size: string;
  declare backdropblur: string;
  declare titlesize: string;
  declare titleleading: string;
  declare titleface: string;
  declare titlecase: string;
  declare titletracking: string;
  declare closelabel: string;

  #dialog: HTMLDialogElement | undefined;
  #heading: HTMLElement | undefined;
  #closer: HTMLElement | undefined;
  #body: HTMLElement | undefined;

  /** Builds the surface once, and moves what the page put inside the block into its body and its footer. */
  #build(): HTMLDialogElement {
    const dialog = document.createElement('dialog');
    // The block's own `title` attribute holds its heading. An empty one here keeps the browser from showing it as a hover hint.
    dialog.setAttribute('title', '');

    // The top stays in view while the body scrolls under it.
    const top = document.createElement('div');
    top.className = TOP;
    const heading = document.createElement(blockTag('heading'));
    heading.id = nextId('ir-dialog-title');
    heading.className = 'ir:min-w-0';
    const closer = document.createElement(blockTag('close-button'));
    closer.className = 'ir:flex-none';
    top.append(heading, closer);

    const body = document.createElement('div');
    body.className = BODY;
    const footer = document.createElement('div');
    footer.className = FOOTER;
    for (const node of [...this.childNodes]) (node instanceof HTMLElement && node.dataset.irSlot === 'footer' ? footer : body).append(node);
    // An empty footer takes no room and draws no fade.
    footer.hidden = footer.childElementCount === 0;

    dialog.setAttribute('aria-labelledby', heading.id);
    dialog.append(top, body, footer);
    // Escape, the close button and a form inside all end here. The page hears one event.
    dialog.addEventListener('close', () => {
      if (this.flag('open')) this.raise('close', {});
    });
    this.append(dialog);
    this.#dialog = dialog;
    this.guardChildren(() => [this.#dialog]);
    this.#heading = heading;
    this.#closer = closer;
    this.#body = body;
    return dialog;
  }

  protected override update(): void {
    const title = this.getAttribute('title') ?? '';
    const closeLabel = this.getAttribute('closelabel') ?? '';
    if (title === '' || closeLabel === '') {
      this.#dialog?.remove();
      this.dataset.irMissing = title === '' ? 'title' : 'closelabel';
      return;
    }
    delete this.dataset.irMissing;
    // The block itself takes no room in the page. Only the dialog shows, and only while it is open.
    this.paint('ir:contents');
    const dialog = this.#dialog ?? this.#build();
    if (dialog.parentElement !== this) this.append(dialog);
    const width = this.scaleStep('width', '');
    // A full width already fills the screen, so a height step is not drawn with it (the check refuses the two together).
    const height = width === 'full' ? '' : this.scaleStep('height', '');
    const tall = height === '' || height === 'fit' ? '' : `ir-height-${height} ${TALL}`;
    dialog.className = `${SURFACE} ${width === 'full' ? FULL : `${PANEL} ${width === '' ? '' : `ir-panel-${width}`} ${tall}`} ${this.space(['size']) || 'ir:text-ir-size-body'} ${blurClasses(this.scaleStep('backdropblur', ''))}`
      .replace(/\s+/g, ' ')
      .trim();
    this.#body?.classList.toggle('ir:grow', tall !== '');
    this.#heading?.setAttribute('rank', '2');
    dressTitle(this, this.#heading);
    this.#heading?.setAttribute('text', title);
    this.#closer?.setAttribute('label', closeLabel);

    const wanted = this.flag('open');
    if (wanted && !dialog.open && this.isConnected) dialog.showModal();
    else if (!wanted && dialog.open) dialog.close();
  }
}

reflect(IrDialog);
