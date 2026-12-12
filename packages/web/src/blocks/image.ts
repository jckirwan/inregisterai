import { IrBlock, reflect } from './base.ts';
import { registeredPictures } from './pictures.ts';

/**
 * `ir-image`: a registered picture or logo, drawn by name. Props: `name`, `fit`, `ratio`, `round`, `width`, `ring`, `glow`.
 *
 * The page names the image; the registry says what file it is, how big it is and what it shows. Nothing else about the
 * picture is on the page: no address, no alt text typed in. A brand that has its own picture of the image shows that one:
 * every picture is drawn, and the brand's stylesheet shows the one it has, so a page drawn on a server is right for
 * every brand. Each picture carries its width and height, so the page keeps room for it while it loads. It never grows
 * wider than the space it is in.
 *
 * What a screen reader says is the image's alt text, from the shared words in the page's language. A decorative image has
 * none and is hidden from screen readers. An image that is not registered, or has no alt text in this language, draws nothing.
 * The block raises `load` and `error` when a picture file arrives or fails.
 *
 * `ring` and `glow` draw an edge and a soft light round the picture, each a step the brand sets. With `round: round`
 * they make a round photo with a ring and a glow. They are only looks: what the picture says is in its alt text.
 */
export class IrImage extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['name', 'fit', 'ratio', 'round', 'width', 'ring', 'glow'] as const;

  declare name: string;
  declare fit: string;
  declare ratio: string;
  declare round: string;
  declare width: string;
  declare ring: string;
  declare glow: string;

  protected override update(): void {
    // With a shape or a width the picture fills what it is given and is cropped or fitted by `fit`.
    const shaped = this.hasAttribute('ratio') || this.hasAttribute('width');
    const fit = this.choice('fit', ['cover', 'contain'] as const, 'cover') === 'contain' ? 'object-contain' : 'object-cover';
    // A ring and a glow are drawn together, each read from the brand, so a round photo can have both.
    const halo = this.hasAttribute('ring') || this.hasAttribute('glow') ? 'ir-halo' : '';
    const shape = `${shaped ? `w-full ${fit}` : 'h-auto'} ${this.looks(['ratio', 'round', 'ring', 'glow'])} ${halo}`.replace(/\s+/g, ' ').trim();
    const drawn = registeredPictures(this.getAttribute('name') ?? '', this.language(), shape, event => this.raise(event, {}));
    if ('missing' in drawn) {
      this.replaceChildren();
      this.dataset.irMissing = drawn.missing;
      return;
    }
    delete this.dataset.irMissing;
    this.paint(`block min-w-0 ${this.looks(['width'])}`);
    this.replaceChildren(...drawn.pictures);
  }
}

reflect(IrImage);
