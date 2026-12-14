import { IrBlock, reflect } from '../../../packages/web/src/blocks/base.ts';

/**
 * SPIKE atom `x-overlay-surface`: the browser's own `<dialog>` as a bare surface, with the coded dialog's looks (every value a
 * brand setting, the same classes `dialog.ts` writes). It draws no control and holds no word. It does not open itself: a
 * behaviour (`trap-focus`) opens it as a modal. Props: `labelledby` (the id of what names it; the composition binds it to a ref).
 *
 * What the page puts inside goes inside the dialog, once (children: stable, like the coded dialog).
 */
const LOOK =
  'ir:ir-frame-card ir:ir-motion-backdrop ir:ir-motion-dialog ir:overflow-auto ir:bg-ir-overlay ir:p-0 ir:font-ir-body ir:text-ir-ink ir:backdrop:bg-ir-backdrop ir:m-auto ir:max-h-[calc(100dvh-var(--space-5)*2)] ir:w-[calc(100%-var(--space-5)*2)] ir:max-w-[var(--ir-panel,var(--panel-regular))] ir:rounded-ir-card ir:text-ir-size-body';

export class IrXOverlaySurface extends IrBlock {
  static readonly observedAttributes = ['labelledby'] as const;
  declare labelledby: string;

  #dialog: HTMLDialogElement | undefined;

  /** The dialog, made the first time it is asked for, with what the page put inside moved into it. */
  get dialog(): HTMLDialogElement {
    if (this.#dialog === undefined) {
      const dialog = document.createElement('dialog');
      dialog.className = LOOK;
      dialog.append(...this.childNodes);
      this.append(dialog);
      this.#dialog = dialog;
    }
    return this.#dialog;
  }

  protected override update(): void {
    this.paint('ir:contents');
    const dialog = this.dialog;
    const by = this.getAttribute('labelledby') ?? '';
    if (by === '') dialog.removeAttribute('aria-labelledby');
    else dialog.setAttribute('aria-labelledby', by);
  }
}

reflect(IrXOverlaySurface);
