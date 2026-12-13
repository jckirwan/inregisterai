import { IrBlock, reflect } from './base.ts';
import { contentPicture, registeredPictures } from './pictures.ts';

export type { ContentPicture } from './pictures.ts';

/**
 * `ir-image`: a registered picture or logo, drawn by name, or a picture from content. Props: `name`, `picture`, `fit`,
 * `ratio`, `round`, `width`, `ring`, `glow`, `backing` (a step of the surface scale) and `padding` (a step of the space scale).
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
 * In place of `name`, a page may bind `picture` to content: `{ src, alt, width?, height? }` (0031). It is drawn only when its
 * address is `https:` on a host listed in `pictureHosts` in inregister.json and its alt text is not blank. Anything else
 * draws nothing, says why on the console, and marks the block `data-ir-missing`.
 *
 * `ring` and `glow` draw an edge and a soft light round the picture, each a step the brand sets. With `round: round`
 * they make a round photo with a ring and a glow. They are only looks: what the picture says is in its alt text.
 * `backing` draws one of the brand's surfaces behind the picture, and `padding` leaves room round it, so a dark logo can be read on
 * a dark card (`backing: inverse`). Both sit inside the picture's width and corner.
 * Shaping and these looks work the same for both kinds of picture.
 */
export class IrImage extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['name', 'picture', 'fit', 'ratio', 'round', 'width', 'ring', 'glow', 'backing', 'padding'] as const;

  declare backing: string;
  declare padding: string;

  declare name: string;
  declare fit: string;
  declare ratio: string;
  declare round: string;
  declare width: string;
  declare ring: string;
  declare glow: string;

  #picture: unknown;

  /** A picture from content: `{ src, alt, width?, height? }`, handed in as a property, or as JSON in the attribute (0031). */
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

  protected override update(): void {
    // With a shape or a width the picture fills what it is given and is cropped or fitted by `fit`.
    const shaped = this.hasAttribute('ratio') || this.hasAttribute('width');
    const fit = this.choice('fit', ['cover', 'contain'] as const, 'cover') === 'contain' ? 'ir:object-contain' : 'ir:object-cover';
    // A ring and a glow are drawn together, each read from the brand, so a round photo can have both.
    const halo = this.hasAttribute('ring') || this.hasAttribute('glow') ? 'ir:ir-halo' : '';
    // A backing is one of the brand's surfaces behind the picture, with room round it from the space scale, inside the picture's width.
    const backed = this.hasAttribute('backing') || this.hasAttribute('padding') ? 'ir:box-border' : '';
    const shape = `${shaped ? `ir:w-full ${fit}` : 'ir:h-auto'} ${this.looks(['ratio', 'round', 'ring', 'glow', 'backing', 'padding'])} ${halo} ${backed}`.replace(/\s+/g, ' ').trim();
    const raise = (event: 'load' | 'error'): void => this.raise(event, {});
    const fromContent = this.picture !== undefined && !this.hasAttribute('name');
    const drawn = fromContent ? contentPicture(this.picture, shape, raise) : registeredPictures(this.getAttribute('name') ?? '', this.language(), shape, raise);
    if ('missing' in drawn) {
      this.replaceChildren();
      this.dataset.irMissing = drawn.missing;
      if ('why' in drawn) console.warn(`InRegisterAi: image left out a picture ${drawn.why}.`);
      return;
    }
    delete this.dataset.irMissing;
    this.paint(`ir:block ir:min-w-0 ${this.looks(['width'])}`);
    this.replaceChildren(...drawn.pictures);
  }
}

// `picture` takes an object, so it keeps its own property and is not reflected as a plain attribute.
const ownPicture = Object.getOwnPropertyDescriptor(IrImage.prototype, 'picture');
reflect(IrImage);
if (ownPicture !== undefined) Object.defineProperty(IrImage.prototype, 'picture', ownPicture);
