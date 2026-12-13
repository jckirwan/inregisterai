import { nextId } from './ids.ts';
import { IrBlock, reflect } from './base.ts';
import { blurClasses, dressTitle, paintSurface } from './panel.ts';
import { blockTag } from './register.ts';

const SIDES = ['end', 'start', 'bottom', 'top'] as const;

/**
 * Where the drawer sits and which way it slides in from (`--ir-from`, read by `ir-motion-drawer`). It turns round in a language that reads
 * the other way. The slide takes its time and pace from the brand's motion settings, and does not run for a person who asked for less motion.
 */
const SIDE_LOOK: Readonly<Record<(typeof SIDES)[number], string>> = {
  end: 'ir:ms-auto ir:me-0',
  start: 'ir:me-auto ir:ms-0',
  bottom: 'ir:mt-auto ir:mb-0',
  top: 'ir:mb-auto ir:mt-0',
};

/** Where a slide starts from, off the edge it comes in from. */
const FROM_LOOK: Readonly<Record<(typeof SIDES)[number], string>> = {
  end: 'ir:[--ir-from:100%] ir:rtl:[--ir-from:-100%]',
  start: 'ir:[--ir-from:-100%] ir:rtl:[--ir-from:100%]',
  bottom: 'ir:[--ir-from:0%] ir:[--ir-from-y:100%]',
  top: 'ir:[--ir-from:0%] ir:[--ir-from-y:-100%]',
};

/**
 * A side sheet fills the height, as wide as its step of the panel scale (`--ir-panel`, the small step when none is named), and never
 * wider than the screen. A sheet from the top or the bottom fills the width and grows only as tall as the brand allows.
 */
const SIZE_LOOK: Readonly<Record<(typeof SIDES)[number], string>> = {
  end: 'ir:h-dvh ir:w-[min(var(--ir-panel,var(--drawer-width)),100%)]',
  start: 'ir:h-dvh ir:w-[min(var(--ir-panel,var(--drawer-width)),100%)]',
  bottom: 'ir:h-auto ir:max-h-(--sheet-max) ir:w-full',
  top: 'ir:h-auto ir:max-h-(--sheet-max) ir:w-full',
};

/** At the full step a drawer from any side fills the whole screen. */
const FULL_LOOK = 'ir:h-dvh ir:max-h-none ir:w-full';

const MOTIONS = ['slide', 'spring', 'fade', 'none'] as const;

/**
 * How the drawer comes and goes. Slide moves it in from its edge at the brand's pace. Spring does the same at the brand's spring
 * pace, which goes a little past and settles. Fade lets it appear in place. None shows and hides it at once. Every time and pace
 * is a brand motion setting, and none of it runs for a person who asked for less motion (`ir-motion-drawer`).
 */
function motionLook(motion: (typeof MOTIONS)[number], side: (typeof SIDES)[number]): string {
  if (motion === 'none') return '';
  if (motion === 'fade') return 'ir:ir-motion-drawer ir:[--ir-from:0%] ir:[--ir-from-y:0%] ir:[--ir-from-opacity:0]';
  return `ir:ir-motion-drawer ${FROM_LOOK[side]} ${motion === 'spring' ? 'ir:[--ir-pace:var(--motion-spring)]' : ''}`;
}

/**
 * `ir-drawer`: a panel that slides in from one side and must be dealt with before going on.
 * Props: `open`, `side`, `width` (a step of the panel scale; `full` fills the screen from any side), `motion` (`slide`, `spring`,
 * `fade` or `none`), `surface` (a step of the surface scale, the overlay surface when left out; `inverse` draws a light panel on a
 * dark page, or a dark one on a light page), `backdropblur` (a step of the blur scale, for the page behind it) and the look of its title:
 * `titlesize`, `titleleading`, `titleface`, `titlecase` and `titletracking`, handed to its heading. Text slots: `title` and `closelabel` (both required). Slot: `body` (its children). Event: `close`.
 *
 * It is the side version of the dialog, and works the same way. It is the browser's own `<dialog>`, opened with `showModal()`,
 * so the browser keeps focus inside it, makes the page behind it out of reach, and closes it on Escape. Its heading and its
 * close button are the `heading` and `close-button` blocks. `side` is `end` (the default) or `start`, which follow the reading
 * direction, or `bottom` or `top`, a sheet across the width that grows only as tall as `--sheet-max`. It raises `close`, and the page ties that to a named action that sets `open` back.
 * With no title or no close label nothing is drawn.
 */
export class IrDrawer extends IrBlock {
  static readonly observedAttributes = ['open', 'side', 'width', 'motion', 'surface', 'backdropblur', 'titlesize', 'titleleading', 'titleface', 'titlecase', 'titletracking', 'title', 'closelabel'] as const;

  declare surface: string;
  declare backdropblur: string;
  declare titlesize: string;
  declare titleleading: string;
  declare titleface: string;
  declare titlecase: string;
  declare titletracking: string;

  declare open: string;
  declare side: string;
  declare width: string;
  declare motion: string;
  declare title: string;
  declare closelabel: string;

  #dialog: HTMLDialogElement | undefined;
  #heading: HTMLElement | undefined;
  #closer: HTMLElement | undefined;

  /** Builds the surface once, and moves what the page put inside the block into its body. */
  #build(): HTMLDialogElement {
    const dialog = document.createElement('dialog');
    // The block's own `title` attribute holds its heading. An empty one here keeps the browser from showing it as a hover hint.
    dialog.setAttribute('title', '');

    const top = document.createElement('div');
    top.className = 'ir:flex ir:items-start ir:justify-between ir:gap-ir-3';
    const heading = document.createElement(blockTag('heading'));
    heading.id = nextId('ir-drawer-title');
    heading.className = 'ir:min-w-0';
    const closer = document.createElement(blockTag('close-button'));
    closer.className = 'ir:flex-none';
    top.append(heading, closer);

    const body = document.createElement('div');
    body.className = 'ir:mt-ir-3 ir:flex ir:flex-col ir:gap-ir-3';
    body.append(...this.childNodes);

    dialog.setAttribute('aria-labelledby', heading.id);
    dialog.append(top, body);
    // Escape, the close button and a form inside all end here. The page hears one event.
    dialog.addEventListener('close', () => {
      if (this.flag('open')) this.raise('close', {});
    });
    this.#pull(dialog);
    this.append(dialog);
    this.guardChildren(() => [dialog]);
    this.#dialog = dialog;
    this.#heading = heading;
    this.#closer = closer;
    return dialog;
  }

  /**
   * Pulling the sheet back the way it came in closes it, once it has gone more than a third of the way. Letting go sooner puts it back.
   * This is only a second way to close: the close button and the Escape key do the same, so dragging is never the only way (WCAG 2.5.7).
   * A press on a control or a link inside the sheet is never taken as a pull.
   */
  #pull(dialog: HTMLDialogElement): void {
    let from: { x: number; y: number } | undefined;
    const along = (event: PointerEvent): number => {
      if (from === undefined) return 0;
      const side = this.choice('side', SIDES, 'end');
      const flip = getComputedStyle(this).direction === 'rtl' ? -1 : 1;
      const moved = side === 'bottom' ? event.clientY - from.y : side === 'top' ? from.y - event.clientY : (side === 'end' ? 1 : -1) * flip * (event.clientX - from.x);
      return Math.max(0, moved);
    };
    const place = (distance: number): void => {
      const side = this.choice('side', SIDES, 'end');
      const flip = getComputedStyle(this).direction === 'rtl' ? -1 : 1;
      const signed = side === 'bottom' ? distance : side === 'top' ? -distance : (side === 'end' ? 1 : -1) * flip * distance;
      dialog.style.transition = distance === 0 ? '' : 'none';
      dialog.style.translate = distance === 0 ? '' : side === 'bottom' || side === 'top' ? `0 ${signed}px` : `${signed}px 0`;
    };
    dialog.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !dialog.open) return;
      if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea, [contenteditable]') !== null) return;
      from = { x: event.clientX, y: event.clientY };
      dialog.setPointerCapture?.(event.pointerId);
    });
    dialog.addEventListener('pointermove', event => {
      if (from !== undefined) place(along(event));
    });
    const end = (event: PointerEvent): void => {
      if (from === undefined) return;
      const far = along(event);
      const side = this.choice('side', SIDES, 'end');
      const size = side === 'bottom' || side === 'top' ? dialog.offsetHeight : dialog.offsetWidth;
      from = undefined;
      place(0);
      if (size > 0 && far > size / 3) dialog.close();
    };
    dialog.addEventListener('pointerup', end);
    dialog.addEventListener('pointercancel', () => {
      from = undefined;
      place(0);
    });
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
    // The block itself takes no room in the page. Only the drawer shows, and only while it is open.
    this.paint('ir:contents');
    const dialog = this.#dialog ?? this.#build();
    if (dialog.parentElement !== this) this.append(dialog);
    const side = this.choice('side', SIDES, 'end');
    const width = this.scaleStep('width', '');
    const size = width === 'full' ? FULL_LOOK : `${SIZE_LOOK[side]} ${width === '' ? '' : `ir-panel-${width}`}`;
    const fill = paintSurface(this, dialog, this.scaleStep('surface', ''), 'ir:bg-ir-overlay');
    dialog.className = `ir:ir-frame-card ir:m-0 ${size} ir:max-w-none ir:overflow-auto ${fill} ir:p-ir-4 ir:font-ir-body ir:text-ir-size-body ir:text-ir-ink ir:backdrop:bg-ir-backdrop ir:ir-motion-backdrop ${blurClasses(this.scaleStep('backdropblur', ''))} ${motionLook(this.choice('motion', MOTIONS, 'slide'), side)} ${SIDE_LOOK[side]}`;
    this.#heading?.setAttribute('rank', '2');
    dressTitle(this, this.#heading);
    this.#heading?.setAttribute('text', title);
    this.#closer?.setAttribute('label', closeLabel);

    const wanted = this.flag('open');
    if (wanted && !dialog.open && this.isConnected) dialog.showModal();
    else if (!wanted && dialog.open) dialog.close();
  }
}

reflect(IrDrawer);
