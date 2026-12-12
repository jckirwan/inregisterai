import { pictureAddressProblem } from '../address.ts';
import { currentDefinition } from '../defaults.ts';
import type { WebDefinition, WebImage } from '../definition.ts';
import { IrBlock, reflect } from './base.ts';

/** A picture from content, as the image block's `picture` takes it (0031). */
export interface ContentPicture {
  /** A full `https:` address on a host listed in `pictureHosts`. */
  readonly src: string;
  /** What the picture shows, in the page's language. Required. */
  readonly alt: string;
  /** The picture's size in pixels, so the page keeps room for it while it loads. */
  readonly width?: number;
  readonly height?: number;
}

/** The words for one language, falling back to the language without its region (`pt` for `pt-BR`), then the default language. */
function wordsFor(definition: WebDefinition, language: string): Readonly<Record<string, unknown>> {
  const words = definition.words;
  return words[language] ?? words[language.split('-')[0] ?? ''] ?? words[definition.manifest.defaultLanguage] ?? {};
}

/**
 * `ir-image`: a registered picture or logo, drawn by name. Props: `name`, `fit`, `ratio`, `round`, `width`.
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
 * address is `https:` on a host listed in `pictureHosts` in inregister.json and its alt text is not blank.
 */
export class IrImage extends IrBlock {
  protected override readonly handsOn = true;

  static readonly observedAttributes = ['name', 'picture', 'fit', 'ratio', 'round', 'width'] as const;

  declare name: string;
  declare fit: string;
  declare ratio: string;
  declare round: string;
  declare width: string;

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
    const definition = currentDefinition();
    if (this.picture !== undefined && !this.hasAttribute('name')) {
      this.#drawPicture(definition);
      return;
    }
    const name = this.getAttribute('name') ?? '';
    const items = definition?.images?.items;
    const image: WebImage | undefined = items !== undefined && Object.hasOwn(items, name) ? items[name] : undefined;
    if (definition === undefined || image === undefined) {
      this.replaceChildren();
      this.dataset.irMissing = 'name';
      return;
    }
    const word = image.alt === undefined ? undefined : wordsFor(definition, this.language())[image.alt];
    const alt = image.decorative === true ? '' : typeof word === 'string' ? word : '';
    if (image.decorative !== true && alt === '') {
      this.replaceChildren();
      this.dataset.irMissing = 'alt';
      return;
    }
    delete this.dataset.irMissing;
    const shape = this.#shape();
    const keys = Object.keys(image.variants);
    this.replaceChildren(
      ...keys.map(key => {
        const variant = image.variants[key];
        const picture = document.createElement('img');
        // With one picture it is always shown. With several, the brand's own stylesheet shows the one the brand has.
        picture.className = keys.length > 1 ? `ir-img-${name}-${key} ${shape} max-w-full` : `block ${shape} max-w-full`;
        picture.alt = alt;
        picture.loading = 'lazy';
        picture.decoding = 'async';
        picture.addEventListener('load', () => this.raise('load', {}));
        picture.addEventListener('error', () => this.raise('error', {}));
        this.pass(picture, 'width', variant?.width);
        this.pass(picture, 'height', variant?.height);
        this.pass(picture, 'src', variant?.url);
        return picture;
      }),
    );
  }

  /** Paints the block and gives the classes of the picture inside it. With a shape or a width the picture fills what it is given and is cropped or fitted by `fit`. */
  #shape(): string {
    this.paint(`block min-w-0 ${this.looks(['width'])}`);
    const shaped = this.hasAttribute('ratio') || this.hasAttribute('width');
    const fit = this.choice('fit', ['cover', 'contain'] as const, 'cover') === 'contain' ? 'object-contain' : 'object-cover';
    return `${shaped ? `w-full ${fit}` : 'h-auto'} ${this.looks(['ratio', 'round'])}`.trim();
  }

  /**
   * A picture from content (0031). Its address must be `https:` on a host the definition lists in `pictureHosts`, and its alt
   * text is required. Anything else draws nothing, says why on the console, and marks the block `data-ir-missing`.
   */
  #drawPicture(definition: WebDefinition | undefined): void {
    const given = this.picture;
    const picture = typeof given === 'object' && given !== null && !Array.isArray(given) ? (given as Readonly<Record<string, unknown>>) : {};
    const src = typeof picture['src'] === 'string' ? picture['src'] : '';
    const alt = typeof picture['alt'] === 'string' ? picture['alt'].trim() : '';
    const why = src === '' ? 'has no address' : pictureAddressProblem(src, definition?.manifest.pictureHosts ?? []);
    if (why !== undefined || alt === '') {
      this.replaceChildren();
      this.dataset.irMissing = why !== undefined ? 'picture' : 'alt';
      console.warn(why !== undefined ? `InRegisterAi: image left out a picture whose address ${why}. Only https: addresses on the hosts in pictureHosts are drawn.` : 'InRegisterAi: image left out a picture with no alt text. A picture from content always needs alt text.');
      return;
    }
    delete this.dataset.irMissing;
    const element = document.createElement('img');
    element.className = `block ${this.#shape()} max-w-full`;
    element.alt = alt;
    element.loading = 'lazy';
    element.decoding = 'async';
    element.addEventListener('load', () => this.raise('load', {}));
    element.addEventListener('error', () => this.raise('error', {}));
    const size = (value: unknown): number | undefined => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined);
    this.pass(element, 'width', size(picture['width']));
    this.pass(element, 'height', size(picture['height']));
    this.pass(element, 'src', src.trim());
    this.replaceChildren(element);
  }
}

// `picture` takes an object, so it keeps its own property and is not reflected as a plain attribute.
const ownPicture = Object.getOwnPropertyDescriptor(IrImage.prototype, 'picture');
reflect(IrImage);
if (ownPicture !== undefined) Object.defineProperty(IrImage.prototype, 'picture', ownPicture);
