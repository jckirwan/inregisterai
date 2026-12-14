import { IrBlock, reflect } from './base.ts';
import { nextId } from './ids.ts';
import { blurClasses } from './panel.ts';
import { holdPictures } from './pictures.ts';
import { blockTag } from './register.ts';

/** The settings that shape the picture, handed to both images as they are. `width` is the lightbox's own. */
const SHAPE = ['name', 'fit', 'ratio', 'round', 'backing', 'padding'] as const;

/** The button that opens the full view sits on the picture's top corner, at the end of the reading direction. */
const OPENER = 'ir:absolute ir:top-ir-2 ir:end-ir-2';

/**
 * The full view: centred, never wider or taller than the screen less the brand's fifth space on each side. It is the overlay
 * surface with the card's frame, so the close button and its focus ring read on it in every brand.
 */
const VIEW =
  'ir:ir-frame-card ir:ir-motion-backdrop ir:ir-motion-dialog ir:m-auto ir:max-h-[calc(100dvh-var(--space-5)*2)] ir:max-w-[calc(100vw-var(--space-5)*2)] ir:overflow-auto ir:rounded-ir-card ir:bg-ir-overlay ir:p-ir-3 ir:font-ir-body ir:text-ir-ink ir:backdrop:bg-ir-backdrop';

/** The picture in the full view is as big as it is, but never bigger than the view, and never cropped. */
const FULL = 'ir:block ir:min-w-0 ir:[&_img]:mx-auto ir:[&_img]:max-h-[calc(100dvh-var(--space-5)*2-var(--space-3)*3-var(--spacing-ir-tap))] ir:[&_img]:w-auto ir:[&_img]:max-w-full';

/**
 * `ir-lightbox`: a picture that opens full size over the page when pressed.
 * Props: the image's `name` or `picture`, `fit`, `ratio`, `round`, `width`, `backing` and `padding`, and `backdropblur` (a step of the blur
 * scale, for the page behind the full view), and `tap` (a step of the tap scale, the least size of its open and close buttons). Text slots: `openlabel` and `closelabel` (both required).
 *
 * It is drawn from the blocks on the list: an `image`, an `icon-button` on its top corner that opens the full view, and a
 * `close-button` in the full view. Pressing the picture opens it too; the button is the way for the keyboard and a screen reader.
 * The full view is the browser's own `<dialog>`, opened with `showModal()`: focus goes into it, the page behind is out of reach,
 * and Escape, the close button or a press outside the picture closes it. Focus then goes back to the button that opens it.
 * The full view is named by the picture's alt text.
 *
 * The picture in the full view does not load until the view first opens, and it never keeps the page waiting while it is shut.
 * With no open label or no close label nothing is drawn.
 */
export class IrLightbox extends IrBlock {
  // It names its full view from the picture its own image block draws, which is drawn on the page, so it draws again each time it goes on (issue 184).
  protected override readonly drawsOnConnect = true;
  static readonly observedAttributes = ['name', 'picture', 'fit', 'ratio', 'round', 'width', 'backing', 'padding', 'backdropblur', 'tap', 'openlabel', 'closelabel'] as const;

  declare name: string;
  declare fit: string;
  declare ratio: string;
  declare round: string;
  declare width: string;
  declare backing: string;
  declare padding: string;
  declare backdropblur: string;
  declare tap: string;
  declare openlabel: string;
  declare closelabel: string;

  #picture: unknown;
  #image: HTMLElement | undefined;
  #opener: HTMLElement | undefined;
  #dialog: HTMLDialogElement | undefined;
  #full: HTMLElement | undefined;
  #closer: HTMLElement | undefined;
  readonly #shown = new WeakSet<Element>();

  /** A picture from content, as the image block takes it: handed in as a property, or as JSON in the attribute (0031). */
  get picture(): unknown {
    if (this.#picture !== undefined) return this.#picture;
    const raw = this.getAttribute('picture');
    if (raw === null || raw.trim() === '') return undefined;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return raw;
    }
  }

  set picture(next: unknown) {
    this.#picture = next;
    if (this.isConnected) this.update();
  }

  /** Builds the picture, its button and the full view once. */
  #build(): void {
    const image = document.createElement(blockTag('image'));
    image.className = 'ir:cursor-zoom-in';
    // Pressing the picture opens the full view. The button on it does the same for the keyboard and a screen reader.
    image.addEventListener('click', () => this.#open());
    const opener = document.createElement(blockTag('icon-button'));
    opener.className = OPENER;
    opener.setAttribute('icon', 'zoom-in');
    opener.addEventListener('press', event => {
      event.stopPropagation();
      this.#open();
    });

    const dialog = document.createElement('dialog');
    const top = document.createElement('div');
    top.className = 'ir:flex ir:justify-end ir:pb-ir-3';
    const closer = document.createElement(blockTag('close-button'));
    top.append(closer);
    const full = document.createElement(blockTag('image'));
    full.className = FULL;
    dialog.append(top, full);
    // A press on the dimmed page around the view, which the browser gives to the dialog itself, closes it.
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      holdPictures(full, true, this.#shown);
      opener.querySelector('button')?.focus();
    });
    this.replaceChildren(image, opener, dialog);
    this.#image = image;
    this.#opener = opener;
    this.#dialog = dialog;
    this.#full = full;
    this.#closer = closer;
  }

  #open(): void {
    const dialog = this.#dialog;
    if (dialog === undefined || dialog.open || !this.isConnected) return;
    if (this.#full !== undefined) holdPictures(this.#full, false, this.#shown);
    dialog.showModal();
  }

  protected override update(): void {
    const openLabel = this.getAttribute('openlabel') ?? '';
    const closeLabel = this.getAttribute('closelabel') ?? '';
    if (openLabel === '' || closeLabel === '') {
      this.replaceChildren();
      this.#image = undefined;
      this.dataset.irMissing = openLabel === '' ? 'openlabel' : 'closelabel';
      return;
    }
    delete this.dataset.irMissing;
    if (this.#image === undefined || this.#image.parentElement !== this) this.#build();
    const width = this.scaleStep('width', '');
    this.paint(`ir:relative ir:block ir:min-w-0 ir:max-w-full ${width === '' ? 'ir:w-fit' : `ir-width-${width}`}`);
    const image = this.#image;
    const full = this.#full;
    const dialog = this.#dialog;
    if (image === undefined || full === undefined || dialog === undefined) return;
    for (const name of SHAPE) this.pass(image, name, this.getAttribute(name));
    // With a width the picture fills the lightbox, which takes the width step.
    this.pass(image, 'width', width === '' ? undefined : 'full');
    // The full view shows the whole picture, never cropped, on the same backing.
    for (const name of ['name', 'backing', 'padding'] as const) this.pass(full, name, this.getAttribute(name));
    full.setAttribute('fit', 'contain');
    const picture = this.picture;
    for (const target of [image, full]) {
      if (picture === undefined || this.hasAttribute('name')) Reflect.set(target, 'picture', undefined);
      else Reflect.set(target, 'picture', picture);
    }
    this.#opener?.setAttribute('label', openLabel);
    this.#closer?.setAttribute('label', closeLabel);
    dialog.className = `${VIEW} ${blurClasses(this.scaleStep('backdropblur', ''))}`.trim();
    if (!dialog.open) holdPictures(full, true, this.#shown);
    // The full view is named by the picture's alt text. A picture that is not drawn, or is decorative, leaves the open label.
    const shown = full.querySelector('img');
    if (shown !== null && shown.alt !== '') {
      if (shown.id === '') shown.id = nextId('ir-lightbox-picture');
      dialog.setAttribute('aria-labelledby', shown.id);
      dialog.removeAttribute('aria-label');
    } else {
      dialog.removeAttribute('aria-labelledby');
      dialog.setAttribute('aria-label', openLabel);
    }
    // A picture that cannot be drawn says so on the lightbox too, as the image block does.
    const missing = image.dataset.irMissing;
    if (missing === undefined) delete this.dataset.irMissing;
    else this.dataset.irMissing = missing;
  }
}

// `picture` takes an object, so it keeps its own property and is not reflected as a plain attribute.
const ownPicture = Object.getOwnPropertyDescriptor(IrLightbox.prototype, 'picture');
reflect(IrLightbox);
if (ownPicture !== undefined) Object.defineProperty(IrLightbox.prototype, 'picture', ownPicture);
