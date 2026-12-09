import { IrBlock, reflect } from './base.ts';

/**
 * `ir-image`: a picture. Props: `src`, `width`, `height`. Text slot: `description` (required).
 *
 * The description is what people who cannot see the picture get. With no description the picture is not drawn at all.
 * `width` and `height` are the size of the picture file. With them the page keeps room for the picture while it loads.
 * The picture never grows wider than the space it is in.
 */
export class IrImage extends IrBlock {
  static readonly observedAttributes = ['description', 'src', 'width', 'height'] as const;

  declare description: string;
  declare src: string;
  declare width: string;
  declare height: string;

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
    image.alt = description;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.className = 'block h-auto max-w-full';
    this.pass(image, 'width', this.count('width'));
    this.pass(image, 'height', this.count('height'));
    this.pass(image, 'src', this.getAttribute('src'));
  }
}

reflect(IrImage);
