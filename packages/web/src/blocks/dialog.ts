import { nextId } from './ids.ts';
import { IrBlock, reflect } from './base.ts';
import { blurClasses, dressTitle } from './panel.ts';
import { blockTag } from './register.ts';

/** The surface every dialog shares. Every value is a brand setting. */
const SURFACE = ['ir:ir-motion-backdrop', 'ir:ir-motion-dialog'];
const FILL = ['ir:bg-ir-overlay', 'ir:p-0', 'ir:font-ir-body', 'ir:text-ir-ink', 'ir:backdrop:bg-ir-backdrop'];

const EDGES = ['card', 'line', 'strong', 'none'] as const;

/** The edge round the dialog, each from the brand: the card's edge and shadow, a thin line, the card's edge in the strong line colour, or none. */
const EDGE_CLASSES: Readonly<Record<(typeof EDGES)[number], string>> = {
  card: 'ir:ir-frame-card',
  line: 'ir:ir-frame-rule',
  strong: 'ir:ir-frame-strong',
  none: 'ir:border-0 ir:shadow-none',
};

const SCROLLS = ['dialog', 'body'] as const;

/**
 * A dialog on a step of the panel scale: centred, as wide as the step (`--ir-panel`, set by `ir-panel-<step>`, the regular
 * step when none is named), and never wider or taller than the screen less the brand's fifth space on each side.
 */
const PANEL = 'ir:m-auto ir:max-h-[calc(100dvh-var(--space-5)*2)] ir:w-[calc(100%-var(--space-5)*2)] ir:max-w-[var(--ir-panel,var(--panel-regular))]';

/**
 * A dialog on a step of the panel height scale is that tall (`--ir-panel-height`, set by `ir-height-<step>`), never taller than the
 * screen less the room round it. Its parts stand in a column, so the footer stays at the bottom when the body is short.
 */
const TALL = 'ir:h-[min(var(--ir-panel-height),calc(100dvh-var(--space-5)*2))] ir:open:flex ir:open:flex-col';

/** A dialog at the full step fills the whole screen. */
const FULL = 'ir:m-0 ir:h-dvh ir:max-h-none ir:w-full ir:max-w-none';

/** When only the body scrolls, the dialog stands its parts in a column and the body takes the room the others leave. */
const STILL = 'ir:overflow-hidden ir:open:flex ir:open:flex-col';

/** The top holds the title and what is in the head, and the close button. When the dialog scrolls as one, it sticks to the top. */
const TOP = 'ir:flex ir:flex-none ir:items-start ir:justify-between ir:gap-ir-3 ir:bg-ir-overlay';
const STICKY_TOP = 'ir:sticky ir:top-0 ir:z-1';

/** The padding each part has when the dialog takes no padding step: the brand's fourth space round the edge, less between the parts. */
const TOP_ROOM = 'ir:px-ir-4 ir:pt-ir-4 ir:pb-ir-3';
const BODY_ROOM = 'ir:px-ir-4 ir:pb-ir-4';
const FOOTER_ROOM = 'ir:px-ir-4 ir:pb-ir-4 ir:pt-ir-3';

/** With a padding step, each part takes the step all round, and less where two parts meet. */
const TOP_STEP = 'ir:pb-ir-3!';
const BODY_STEP = 'ir:pt-0!';
const FOOTER_STEP = 'ir:pt-ir-3!';

/** The title and what is in the head, one under the other. */
const TITLE = 'ir:flex ir:min-w-0 ir:flex-col ir:gap-ir-2';
const HEAD = 'ir:flex ir:flex-wrap ir:items-center ir:gap-ir-2';

/** The body when the dialog scrolls as one. */
const BODY = 'ir:flex ir:flex-col ir:gap-ir-3';

/**
 * The body when only the body scrolls: a region of its own, reached with the keyboard, its focus ring drawn inside it. A fade at its
 * end stays at the bottom as it scrolls, from the dialog's surface to clear, as tall as the brand's `--dialog-fade`. It takes no
 * room of its own, goes once the body is scrolled to its end, and is not drawn in forced colours.
 */
const SCROLL_BODY =
  "ir:ir-focus-inset ir:block ir:min-h-0 ir:flex-1 ir:space-y-ir-3 ir:overflow-auto ir:[scrollbar-color:var(--color-muted)_transparent] ir:[scrollbar-width:thin] ir:after:pointer-events-none ir:after:sticky ir:after:bottom-0 ir:after:block ir:after:h-(--dialog-fade) ir:after:-mt-(--dialog-fade) ir:after:bg-linear-to-t ir:after:from-ir-overlay ir:after:to-transparent ir:after:content-[''] ir:data-ir-end:after:invisible ir:forced-colors:after:hidden";

/**
 * The footer holds the dialog's actions. When the dialog scrolls as one it sticks to the bottom, and a fade above it, from the
 * surface colour to clear and as tall as the brand's `--dialog-fade`, shows that there is more to scroll. The fade goes once the
 * dialog is scrolled to its end, so it never covers words that cannot be scrolled to, and it is not drawn in forced colours.
 */
const FOOTER = 'ir:flex ir:flex-none ir:flex-wrap ir:items-center ir:justify-end ir:gap-ir-3 ir:bg-ir-overlay';
const STICKY_FOOTER =
  "ir:sticky ir:bottom-0 ir:z-1 ir:before:pointer-events-none ir:before:absolute ir:before:inset-x-0 ir:before:bottom-full ir:before:h-(--dialog-fade) ir:before:bg-linear-to-t ir:before:from-ir-overlay ir:before:to-transparent ir:before:content-[''] ir:data-ir-end:before:invisible ir:forced-colors:before:hidden";

/** An empty footer, when the dialog scrolls as one, takes no room: it is only there to hold the fade. */
const EMPTY_FOOTER = 'ir:h-0 ir:p-0!';

/**
 * `ir-dialog`: a window over the page that must be dealt with before going on.
 * Props: `open`, `width` (a step of the panel scale), `height` (a step of the panel height scale), `size` (a step of the size scale,
 * for its words), `backdropblur` (a step of the blur scale, for the page behind it), the look of its title (`titlesize`, `titleleading`, `titleface`,
 * `titlecase`, `titletracking` and `titletone`, handed to its heading), `padding` (a step of the space scale, or one per screen), `round` (a step of
 * the radius scale), `edge` (`card`, `line`, `strong` or `none`), `scrolling` (`dialog` or `body`), `resettabs` and `closetap` (a step of the tap scale, handed to its close button as
 * its `tap`, for that button alone). Text slots: `title`
 * and `closelabel` (both required). Slots: `body`, `footer` and `head`. Event: `close`. Left out, each look setting draws the dialog as
 * it always was.
 *
 * With `scrolling` left out or `dialog`, the dialog scrolls as one. Its top, with the heading, the head and the close button, and its
 * footer, with its actions, stick while the body scrolls between them. With `body`, only the body scrolls: the top and the footer
 * stay where they are, and the body is a named region a person reaches with the Tab key and scrolls with the arrow keys. Either way a
 * fade at the end of the scrolling part shows there is more, until it is scrolled to the end.
 *
 * It is the browser's own `<dialog>`, opened with `showModal()`. So the browser keeps focus inside it,
 * makes the page behind it out of reach, and closes it on Escape. Its heading and its close button are the
 * `heading` and `close-button` blocks from the shared list. It makes no control of its own.
 *
 * It does not close itself for good: it raises `close`, and the page ties that to a named action that sets `open` back.
 * With `resettabs`, every set of tabs inside goes back to its first tab each time it opens. With no title or no close label nothing is drawn.
 */
export class IrDialog extends IrBlock {
  // It opens as a modal only on the page, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  static readonly observedAttributes = ['open', 'width', 'height', 'size', 'backdropblur', 'titlesize', 'titleleading', 'titleface', 'titlecase', 'titletracking', 'titletone', 'padding', 'round', 'edge', 'scrolling', 'resettabs', 'closetap', 'title', 'closelabel'] as const;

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
  declare titletone: string;
  declare padding: string;
  declare round: string;
  declare edge: string;
  declare scrolling: string;
  declare resettabs: string;
  declare closetap: string;
  declare closelabel: string;

  #dialog: HTMLDialogElement | undefined;
  #top: HTMLElement | undefined;
  #head: HTMLElement | undefined;
  #heading: HTMLElement | undefined;
  #closer: HTMLElement | undefined;
  #body: HTMLElement | undefined;
  #footer: HTMLElement | undefined;

  /** Builds the surface once, and moves what the page put inside the block into its head, its body and its footer. */
  #build(): HTMLDialogElement {
    const dialog = document.createElement('dialog');
    // The block's own `title` attribute holds its heading. An empty one here keeps the browser from showing it as a hover hint.
    dialog.setAttribute('title', '');

    const top = document.createElement('div');
    const title = document.createElement('div');
    title.className = TITLE;
    const heading = document.createElement(blockTag('heading'));
    heading.id = nextId('ir-dialog-title');
    heading.className = 'ir:min-w-0';
    const head = document.createElement('div');
    head.className = HEAD;
    title.append(heading, head);
    const closer = document.createElement(blockTag('close-button'));
    closer.className = 'ir:flex-none';
    top.append(title, closer);

    const body = document.createElement('div');
    const footer = document.createElement('div');
    for (const node of [...this.childNodes]) {
      const slot = node instanceof HTMLElement ? node.dataset.irSlot : undefined;
      (slot === 'footer' ? footer : slot === 'head' ? head : body).append(node);
    }
    // An empty head takes no room.
    head.hidden = head.childElementCount === 0;

    dialog.setAttribute('aria-labelledby', heading.id);
    dialog.append(top, body, footer);
    // Escape, the close button and a form inside all end here. The page hears one event.
    dialog.addEventListener('close', () => {
      if (this.flag('open')) this.raise('close', {});
    });
    // The fade at the end goes once the scrolling part is scrolled to its end.
    dialog.addEventListener('scroll', this.#atEnd, { passive: true });
    body.addEventListener('scroll', this.#atEnd, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      const watch = new ResizeObserver(this.#atEnd);
      watch.observe(dialog);
      watch.observe(body);
    }
    this.append(dialog);
    this.#dialog = dialog;
    this.guardChildren(() => [this.#dialog]);
    this.#top = top;
    this.#head = head;
    this.#heading = heading;
    this.#closer = closer;
    this.#body = body;
    this.#footer = footer;
    return dialog;
  }

  /** Marks the part that holds the fade `data-ir-end` when there is nothing more to scroll to, so the fade goes. */
  readonly #atEnd = (): void => {
    const body = this.choice('scrolling', SCROLLS, 'dialog') === 'body';
    const scroller = body ? this.#body : this.#dialog;
    const holder = body ? this.#body : this.#footer;
    if (scroller === undefined || holder === undefined) return;
    const end = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 1;
    holder.toggleAttribute('data-ir-end', end);
    // Only the part that holds the fade is marked.
    (body ? this.#footer : this.#body)?.removeAttribute('data-ir-end');
  };

  /** Draws the top, the body and the footer for the way the dialog scrolls, with the padding step when one is named. */
  #dressParts(scrollsBody: boolean, tall: boolean): void {
    const step = this.space(['padding']);
    const room = (own: string, stepped: string): string => (step === '' ? own : `${step} ${stepped}`);
    const footerEmpty = (this.#footer?.childElementCount ?? 0) === 0;
    if (this.#top !== undefined) this.#top.className = `${TOP} ${scrollsBody ? '' : STICKY_TOP} ${room(TOP_ROOM, TOP_STEP)}`.replace(/\s+/g, ' ').trim();
    const body = this.#body;
    if (body !== undefined) {
      body.className = `${scrollsBody ? SCROLL_BODY : BODY} ${room(BODY_ROOM, BODY_STEP)} ${tall && !scrollsBody ? 'ir:grow' : ''}`.replace(/\s+/g, ' ').trim();
      // A body that scrolls on its own is a region a person can reach with the keyboard, named by the dialog's title.
      if (scrollsBody) {
        body.tabIndex = 0;
        body.setAttribute('role', 'region');
        if (this.#heading !== undefined) body.setAttribute('aria-labelledby', this.#heading.id);
      } else {
        body.removeAttribute('tabindex');
        body.removeAttribute('role');
        body.removeAttribute('aria-labelledby');
      }
    }
    const footer = this.#footer;
    if (footer !== undefined) {
      // A body that scrolls on its own holds its own fade, so an empty footer is not drawn. When the dialog scrolls as one, an empty
      // footer stays, taking no room, to hold the fade.
      footer.hidden = footerEmpty && scrollsBody;
      footer.className = `${FOOTER} ${scrollsBody ? '' : STICKY_FOOTER} ${footerEmpty ? EMPTY_FOOTER : room(FOOTER_ROOM, FOOTER_STEP)}`.replace(/\s+/g, ' ').trim();
    }
  }

  /**
   * With `resettabs`, every set of tabs inside goes back to its first tab. Each row of tabs is asked with an `ir-first` event, which
   * the tabs block answers, so the dialog needs to know nothing else about it.
   */
  #resetTabs(): void {
    if (!this.flag('resettabs')) return;
    for (const list of this.querySelectorAll('[role=tablist]')) list.dispatchEvent(new Event('ir-first'));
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
    const full = width === 'full';
    // A full width already fills the screen, so a height step and a corner step are not drawn with it (the check refuses them together).
    const height = full ? '' : this.scaleStep('height', '');
    const tall = height === '' || height === 'fit' ? '' : `ir-height-${height} ${TALL}`;
    const round = full ? '' : this.scaleStep('round', '');
    const scrollsBody = this.choice('scrolling', SCROLLS, 'dialog') === 'body';
    const panel = full ? FULL : `${PANEL} ${round === '' ? 'ir:rounded-ir-card' : `ir-round-${round}`} ${width === '' ? '' : `ir-panel-${width}`} ${tall}`;
    dialog.className = [
      EDGE_CLASSES[this.choice('edge', EDGES, 'card')],
      ...SURFACE,
      scrollsBody ? STILL : 'ir:overflow-auto',
      ...FILL,
      panel,
      this.space(['size']) || 'ir:text-ir-size-body',
      blurClasses(this.scaleStep('backdropblur', '')),
    ]
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    this.#dressParts(scrollsBody, tall !== '');
    this.#heading?.setAttribute('rank', '2');
    dressTitle(this, this.#heading);
    this.#heading?.setAttribute('text', title);
    this.#closer?.setAttribute('label', closeLabel);
    this.passSetting(this.#closer, 'closetap', 'tap');

    const wanted = this.flag('open');
    if (wanted && !dialog.open && this.isConnected) {
      this.#resetTabs();
      dialog.showModal();
    } else if (!wanted && dialog.open) dialog.close();
    this.#atEnd();
  }
}

reflect(IrDialog);
