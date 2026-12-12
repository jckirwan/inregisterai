import { IrBlock, reflect } from './base.ts';

/**
 * `ir-image`: a picture. Props: `src`, `width`, `height`. Text slot: `description` (required).
 *
 * The description is what people who cannot see the picture get. With no description the picture is not drawn at all.
 * With `decorative` the picture is skipped by screen readers. The block raises `load` and `error` when the picture file arrives or fails.
 * `width` and `height` are the size of the picture file. With them the page keeps room for the picture while it loads.
 * The picture never grows wider than the space it is in.
 */
export class IrImage extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['description', 'src', 'width', 'height', 'decorative'] as const;

  declare description: string;
  declare src: string;
  declare width: string;
  declare height: string;
  declare decorative: string;

  #watched: HTMLImageElement | undefined;

  protected override update(): void {
    const description = this.getAttribute('description') ?? '';
    if (description === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'description';
      return;
    }
    delete this.dataset.irMissing;
    this.paint('block min-w-0');
    const image = this.inner('img');
    // A decorative picture has an empty alternative, so a screen reader skips it.
    image.alt = this.flag('decorative') ? '' : description;
    if (this.#watched !== image) {
      this.#watched = image;
      image.addEventListener('load', () => this.raise('load', {}));
      image.addEventListener('error', () => this.raise('error', {}));
    }
    image.loading = 'lazy';
    image.decoding = 'async';
    image.className = 'block h-auto max-w-full';
    this.pass(image, 'width', this.count('width'));
    this.pass(image, 'height', this.count('height'));
    this.pass(image, 'src', this.getAttribute('src'));
  }
}

reflect(IrImage);
