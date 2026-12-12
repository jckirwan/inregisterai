import { nextId } from './ids.ts';
import { IrBlock, reflect } from './base.ts';
import { blockTag } from './register.ts';


/**
 * `ir-dialog`: a window over the page that must be dealt with before going on.
 * Prop: `open`. Text slots: `title` and `closelabel` (both required). Slot: `body` (its children). Event: `close`.
 *
 * It is the browser's own `<dialog>`, opened with `showModal()`. So the browser keeps focus inside it,
 * makes the page behind it out of reach, and closes it on Escape. Its heading and its close button are the
 * `heading` and `close-button` blocks from the shared list. It makes no control of its own.
 *
 * It does not close itself for good: it raises `close`, and the page ties that to a named action that sets `open` back.
 * With no title or no close label nothing is drawn.
 */
export class IrDialog extends IrBlock {
  static readonly observedAttributes = ['open', 'title', 'closelabel'] as const;

  declare open: string;
  declare closelabel: string;

  #dialog: HTMLDialogElement | undefined;
  #heading: HTMLElement | undefined;
  #closer: HTMLElement | undefined;

  /** Builds the surface once, and moves what the page put inside the block into its body. */
  #build(): HTMLDialogElement {
    const dialog = document.createElement('dialog');
    dialog.className = 'ir-frame-card ir-motion-backdrop ir-motion-dialog m-auto max-h-[calc(100dvh-var(--space-5)*2)] w-[calc(100%-var(--space-5)*2)] max-w-lg overflow-auto rounded-ir-card bg-ir-surface p-ir-4 font-ir-body text-ir-size-body text-ir-ink backdrop:bg-ir-backdrop';
    // The block's own `title` attribute holds its heading. An empty one here keeps the browser from showing it as a hover hint.
    dialog.setAttribute('title', '');

    const top = document.createElement('div');
    top.className = 'flex items-start justify-between gap-ir-3';
    const heading = document.createElement(blockTag('heading'));
    heading.id = nextId('ir-dialog-title');
    heading.className = 'min-w-0';
    const closer = document.createElement(blockTag('close-button'));
    closer.className = 'flex-none';
    top.append(heading, closer);

    const body = document.createElement('div');
    body.className = 'mt-ir-3 flex flex-col gap-ir-3';
    body.append(...this.childNodes);

    dialog.setAttribute('aria-labelledby', heading.id);
    dialog.append(top, body);
    // Escape, the close button and a form inside all end here. The page hears one event.
    dialog.addEventListener('close', () => {
      if (this.flag('open')) this.raise('close', {});
    });
    this.append(dialog);
    this.#dialog = dialog;
    this.guardChildren(() => [this.#dialog]);
    this.#heading = heading;
    this.#closer = closer;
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
    this.paint('contents');
    const dialog = this.#dialog ?? this.#build();
    if (dialog.parentElement !== this) this.append(dialog);
    this.#heading?.setAttribute('rank', '2');
    this.#heading?.setAttribute('text', title);
    this.#closer?.setAttribute('label', closeLabel);

    const wanted = this.flag('open');
    if (wanted && !dialog.open && this.isConnected) dialog.showModal();
    else if (!wanted && dialog.open) dialog.close();
  }
}

reflect(IrDialog);
